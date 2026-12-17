const { test, expect, mockApi } = require('./datos-prueba');
const path = require('node:path');

test('inicia sesión con credenciales y cierra sesión', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('alex@example.test');
  await page.getByLabel('Contraseña').fill('clave-segura');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(api.writes.some(write => write.path === '/auth/login' && write.body.correo === 'alex@example.test')).toBeTruthy();
  await page.getByRole('button', { name: /cerrar sesión|salir/i }).click();
  await expect(page).toHaveURL(/\/login/);
});

test('registro valida datos y envía contrato real simulado', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/registro');
  await page.getByLabel('Nombre').fill('Alex Prueba');
  await page.getByLabel('Correo electrónico').fill('alex@example.test');
  await page.getByLabel('Contraseña').fill('clave-segura');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('status').filter({ hasText: 'Tu cuenta está lista.' })).toBeVisible();
  await expect(page.getByLabel('Correo electrónico')).toHaveValue('alex@example.test');
  await expect(page.getByLabel('Contraseña')).toHaveValue('');
  expect(await page.evaluate(() => sessionStorage.getItem('warebet-session'))).toBeNull();
  await page.getByLabel('Contraseña').fill('clave-segura');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(api.writes.find(write => write.path === '/auth/register')?.body).toEqual({ nombre: 'Alex Prueba', correo: 'alex@example.test', clave: 'clave-segura' });
});

test('inicio de sesión muestra error de credenciales', async ({ page }) => {
  const api = await mockApi(page);
  api.errors.set('/auth/login', 401);
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill('alex@example.test');
  await page.getByLabel('Contraseña').fill('clave-invalida');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await page.screenshot({ path: path.resolve('../docs/evidence/frontend/login-error.png'), fullPage: true });
});

test('protege las rutas sin sesión', async ({ page }) => {
  await mockApi(page);
  await page.goto('/eventos');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator('input[type=email]')).toBeVisible();
  await page.screenshot({ path: path.resolve('../docs/evidence/frontend/login-desktop.png'), fullPage: true });
});

test('formulario no envía datos inválidos y muestra errores cerca de campos', async ({ page }) => {
  const api = await mockApi(page);
  await page.goto('/registro');
  await page.getByLabel('Nombre').fill('Alex');
  await page.getByLabel('Correo electrónico').fill('correo-invalido');
  await page.getByLabel('Contraseña').fill('123');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Introduce un correo válido.')).toBeVisible();
  await expect(page.getByText('Usa al menos 8 caracteres.')).toBeVisible();
  expect(api.writes).toHaveLength(0);
});

test('registro rechazado conserva el formulario y permite corregir datos', async ({ page }) => {
  const api = await mockApi(page);
  api.errors.set('/auth/register', 409);
  await page.goto('/registro');
  await page.getByLabel('Nombre').fill('Alex Prueba');
  await page.getByLabel('Correo electrónico').fill('alex@example.test');
  await page.getByLabel('Contraseña').fill('clave-segura');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/registro/);
  await expect(page.getByLabel('Nombre')).toHaveValue('Alex Prueba');
  expect(await page.evaluate(() => sessionStorage.getItem('warebet-session'))).toBeNull();
});

test('recupera acceso con código y vuelve al login sin iniciar sesión', async ({ page }) => {
  await mockApi(page);
  const calls = [];
  await page.route('**/api/auth/recovery/*', async route => {
    const requestPath = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON();
    calls.push({ path: requestPath, body });
    await route.fulfill({ json: requestPath.endsWith('verify') ? { token: 'a'.repeat(64) } : requestPath.endsWith('request') ? { message: 'Si existe recibirás un código.' } : { ok: true } });
  });
  await page.goto('/login');
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
  await page.getByLabel('Correo electrónico').fill('test@example.test');
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Revisa tu correo.' })).toBeVisible();
  await page.getByLabel('Código de seis dígitos').fill('123456');
  await page.getByRole('button', { name: 'Verificar código' }).click();
  await page.getByLabel(/^Nueva contraseña/).fill('new-password');
  await page.getByLabel('Confirmar contraseña').fill('not-matching');
  await page.getByRole('button', { name: 'Guardar nueva contraseña' }).click();
  await expect(page.getByRole('alert')).toContainText('no coinciden');
  expect(calls.filter(call => call.path.endsWith('reset'))).toHaveLength(0);
  await page.getByLabel('Confirmar contraseña').fill('new-password');
  await page.getByRole('button', { name: 'Guardar nueva contraseña' }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('status').filter({ hasText: 'Tu contraseña se actualizó.' })).toBeVisible();
  await expect(page.getByLabel('Correo electrónico')).toHaveValue('test@example.test');
  await expect(page.getByLabel('Contraseña')).toHaveValue('');
  expect(calls[2].body).toEqual({ correo: 'test@example.test', token: 'a'.repeat(64), clave_nueva: 'new-password', clave_confirmacion: 'new-password' });
  expect(await page.evaluate(() => sessionStorage.getItem('warebet-session'))).toBeNull();
});

test('recuperación informa SMTP sin configurar sin simular envío', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/auth/recovery/request', route => route.fulfill({ status: 503, json: { error: 'El envío de recuperación todavía no está configurado.' } }));
  await page.goto('/recuperar');
  await page.getByLabel('Correo electrónico').fill('test@example.test');
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('no está configurado');
  await expect(page.getByRole('heading', { name: 'Vuelve a tu juego.' })).toBeVisible();
});

test('código inválido permite reintentar sin cambiar contraseña', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/auth/recovery/request', route => route.fulfill({ status: 202, json: { message: 'Revisa el correo.' } }));
  await page.route('**/api/auth/recovery/verify', route => route.fulfill({ status: 400, json: { error: 'El código es inválido o ha caducado.' } }));
  await page.goto('/recuperar');
  await page.getByLabel('Correo electrónico').fill('test@example.test');
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  await page.getByLabel('Código de seis dígitos').fill('123456');
  await page.getByRole('button', { name: 'Verificar código' }).click();
  await expect(page.getByRole('alert')).toContainText('inválido');
  await expect(page.getByRole('heading', { name: 'Revisa tu correo.' })).toBeVisible();
});

test('recuperación valida el correo antes de llamar a la API', async ({ page }) => {
  await mockApi(page);
  let calls = 0;
  await page.route('**/api/auth/recovery/request', async route => {
    calls++;
    await route.fulfill({ json: { message: 'No debería enviarse.' } });
  });
  await page.goto('/recuperar');
  await page.getByLabel('Correo electrónico').fill('correo-invalido');
  await page.getByRole('button', { name: 'Enviar código', exact: true }).click();
  await expect(page.getByText('Introduce un correo válido.')).toBeVisible();
  expect(calls).toBe(0);
});


