import { test, expect, type Page } from '@playwright/test';
import { mockApi, type Role } from './fixtures';
import path from 'node:path';

const uncaught = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  uncaught.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
});
test.afterEach(async ({ page }) => {
  expect(uncaught.get(page), 'sin excepciones JavaScript no controladas').toEqual([]);
  expect(await page.locator('body').innerText(), 'texto sin caracteres de reemplazo por errores UTF-8').not.toContain('\uFFFD');
});

async function session(page: Page, role: Role = 'APOSTADOR') {
  const api = await mockApi(page, role);
  await page.addInitScript(token => sessionStorage.setItem('warebet-session', token), api.token);
  return api;
}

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
  await expect(page.getByRole('status').filter({hasText:'Tu cuenta está lista.'})).toBeVisible();
  await expect(page.getByLabel('Correo electrónico')).toHaveValue('alex@example.test');
  await expect(page.getByLabel('Contraseña')).toHaveValue('');
  expect(await page.evaluate(()=>sessionStorage.getItem('warebet-session'))).toBeNull();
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
  await page.screenshot({ path: path.resolve('../docs/evidence/integrante-4-alertas/login-error.png'), fullPage: true });
});

test('protege las rutas sin sesión', async ({ page }) => {
  await mockApi(page);
  await page.goto('/eventos');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator('input[type=email]')).toBeVisible();
  await page.screenshot({ path: path.resolve('../docs/evidence/integrante-4-alertas/login-desktop.png'), fullPage: true });
});

test('dashboard de apostador carga sin excepciones y permite ir a eventos', async ({ page }) => {
  await session(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Eventos deportivos', exact: true })).toBeVisible();
  await page.screenshot({ path: path.resolve('../docs/evidence/integrante-4-alertas/dashboard-apostador.png'), fullPage: true });
  await page.getByRole('link', { name: 'Eventos deportivos', exact: true }).click();
  await expect(page).toHaveURL(/\/eventos/);
});

test('descarta un token expirado antes de mostrar datos protegidos', async ({ page }) => {
  await mockApi(page);
  const expired = `${btoa('{}')}.${btoa(JSON.stringify({ exp: 1 }))}.invalid`;
  await page.addInitScript(token => sessionStorage.setItem('warebet-session', token), expired);
  await page.goto('/eventos');
  await expect(page).toHaveURL(/\/login/);
});

test('consulta eventos con sesión válida y conserva diseño de escritorio', async ({ page }) => {
  await session(page);
  await page.goto('/eventos');
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
  await expect(page.locator('.event-info').getByText(/Atlético Norte/).first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Endpoint no simulado');
  await page.screenshot({ path: path.resolve('../docs/evidence/integrante-4-alertas/eventos-desktop.png'), fullPage: true });
});

test('selecciona y retira una cuota sin crear una apuesta', async ({ page }) => {
  const api = await session(page);
  await page.goto('/eventos');
  const local = page.getByRole('button', { name: /Aurora FC contra Atlético Norte: LOCAL/ });
  await local.click();
  await expect(local).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Apuesta simple')).toBeVisible();
  await page.getByRole('button', { name: 'Quitar Aurora FC' }).click();
  await expect(local).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Todo empieza con una selección.')).toBeVisible();
  expect(api.writes).toHaveLength(0);
});

test('APOSTADOR no puede abrir administración de usuarios por URL', async ({ page }) => {
  await session(page);
  await page.goto('/usuarios');
  await expect(page.getByRole('heading', { name: /usuarios/i })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Acceso restringido' })).toBeVisible();
});

test('GESTOR consulta eventos y apuestas, sin administración de usuarios', async ({ page }) => {
  await session(page, 'GESTOR');
  await page.goto('/eventos');
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /^usuarios$/i })).toHaveCount(0);
  await page.goto('/apuestas');
  await expect(page.getByRole('heading', { name: /apuestas/i }).first()).toBeVisible();
});

test('ADMIN consulta usuarios y reportes', async ({ page }) => {
  await session(page, 'ADMIN');
  await page.goto('/usuarios');
  await expect(page.getByText('alex@example.test', { exact: true }).first()).toBeVisible();
  await page.goto('/reportes');
  await expect(page.getByRole('heading', { name: 'Reportes' })).toBeVisible();
  await page.screenshot({ path: path.resolve('../docs/evidence/integrante-4-alertas/reportes-admin.png'), fullPage: true });
});

test('ADMIN crea usuario y conserva el rol enviado al servidor', async ({ page }) => {
  const api = await session(page, 'ADMIN');
  await page.goto('/usuarios');
  await page.getByRole('button', { name: 'Crear usuario' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill('Nueva Gestora');
  await dialog.getByLabel('Correo electrónico').fill('gestora@example.test');
  await dialog.getByLabel('Contraseña').fill('clave-segura');
  await dialog.getByLabel('Perfil').selectOption('GESTOR');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'POST' && write.path === '/usuarios' && write.body.perfil === 'GESTOR')).toBeTruthy();
});

test('ADMIN edita y elimina un usuario desde la tabla', async ({ page }) => {
  const api = await session(page, 'ADMIN');
  await page.goto('/usuarios');
  const row = page.locator('tr').filter({ hasText: 'alex@example.test' });
  await row.getByRole('button', { name: 'Editar' }).click();
  const edit = page.getByRole('dialog');
  await edit.getByLabel('Nombre').fill('Alex Editado');
  await edit.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(edit).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'PATCH' && write.path === '/usuarios/11' && write.body.nombre === 'Alex Editado')).toBeTruthy();
  await page.locator('tr').filter({ hasText: 'alex@example.test' }).getByRole('button', { name: 'Eliminar' }).click();
  const deletion = page.getByRole('dialog');
  await deletion.getByRole('button', { name: 'Eliminar usuario' }).click();
  await expect(deletion).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'DELETE' && write.path === '/usuarios/11')).toBeTruthy();
});

test('perfil modifica solo nombre y cambia contraseña mediante contratos separados', async ({ page }) => {
  const api = await session(page);
  await page.goto('/perfil');
  await page.getByLabel('Nombre').fill('Alex Actualizado');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cambios guardados' })).toBeVisible();
  expect(api.writes.find(write => write.path === '/auth/me')?.body).toEqual({ nombre: 'Alex Actualizado' });
  await page.getByLabel('Contraseña actual').fill('clave-segura');
  await page.getByLabel('Nueva contraseña').fill('clave-nueva-segura');
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await expect.poll(() => api.writes.some(write => write.path === '/auth/password' && write.body.clave_nueva === 'clave-nueva-segura')).toBeTruthy();
});

test('error HTTP visible y acción de reintento', async ({ page }) => {
  const api = await session(page);
  api.errors.set('/eventos', 503);
  await page.goto('/eventos');
  await expect(page.getByRole('alert').first()).toBeVisible();
  api.errors.delete('/eventos');
  await page.getByRole('button', { name: /reintentar/i }).click();
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
});

test('401 invalida la sesión', async ({ page }) => {
  const api = await session(page);
  api.errors.set('/eventos', 401);
  await page.goto('/eventos');
  await expect(page).toHaveURL(/\/login/);
});

test('eventos se adaptan a móvil sin desbordamiento horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await session(page);
  await page.goto('/eventos');
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: path.resolve('../docs/evidence/integrante-4-alertas/eventos-mobile.png'), fullPage: true });
});

test('lista vacía informa el estado y mantiene navegación utilizable', async ({ page }) => {
  await session(page);
  await page.route('**/api/eventos?*', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/eventos');
  await expect(page.getByText('Todavía no hay registros.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mis apuestas', exact: true })).toBeVisible();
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

test('crea borrador y confirma con PATCH confirmar sin tocar Neon', async ({ page }) => {
  const api = await session(page);
  await page.goto('/eventos');
  await page.getByRole('button', { name: /Aurora FC contra Atlético Norte: LOCAL/ }).click();
  await page.getByLabel('Créditos a apostar').fill('25');
  await page.getByRole('button', { name: 'Crear borrador', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Borrador creado' })).toBeVisible();
  expect(api.writes.find(write => write.path === '/apuestas')?.body).toEqual({ tipo: 'SIMPLE', monto: 25, selecciones: [{ id_evento: 7, seleccion: 'LOCAL' }] });
  await page.goto('/apuestas');
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar apuesta', exact: true }).click();
  await expect(page.getByText('pendiente', { exact: true })).toBeVisible();
  expect(api.writes.some(write => write.method === 'PATCH' && write.path === '/apuestas/23' && write.body.confirmar === true)).toBeTruthy();
});

test('edita y elimina un borrador desde Mis apuestas', async ({ page }) => {
  const api = await session(page);
  await page.goto('/eventos');
  await page.getByRole('button', { name: /Aurora FC contra Atlético Norte: LOCAL/ }).click();
  await page.getByLabel('Créditos a apostar').fill('25');
  await page.getByRole('button', { name: 'Crear borrador', exact: true }).click();
  await page.goto('/apuestas');
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const edit = page.getByRole('dialog');
  await edit.getByLabel('Monto').fill('30');
  await edit.getByRole('button', { name: 'Guardar monto' }).click();
  await expect(edit).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'PATCH' && write.path === '/apuestas/23' && write.body.monto === 30)).toBeTruthy();
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
  const deletion = page.getByRole('dialog');
  await deletion.getByRole('button', { name: 'Eliminar borrador' }).click();
  await expect(deletion).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'DELETE' && write.path === '/apuestas/23')).toBeTruthy();
});

test('GESTOR crea evento con los campos y métodos soportados', async ({ page }) => {
  const api = await session(page, 'GESTOR');
  await page.goto('/eventos');
  await page.getByRole('button', { name: 'Crear evento', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Deporte').fill('Fútbol');
  await dialog.getByLabel('Competencia').fill('Liga de prueba');
  await dialog.getByLabel('Equipo local').fill('Aurora FC');
  await dialog.getByLabel('Equipo visitante').fill('Atlético Norte');
  await dialog.getByLabel('Inicio del evento').fill('2026-12-20T14:00');
  await dialog.getByLabel('Cuota local').fill('1.85');
  await dialog.getByLabel('Cuota empate').fill('3.2');
  await dialog.getByLabel('Cuota visitante').fill('4.1');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'POST' && write.path === '/eventos' && write.body.cuota_local === 1.85)).toBeTruthy();
});

test('GESTOR edita y elimina un evento desde la vista de gestión', async ({ page }) => {
  const api = await session(page, 'GESTOR');
  await page.goto('/eventos');
  await page.getByRole('button', { name: 'Editar' }).click();
  const edit = page.getByRole('dialog');
  await edit.getByLabel('Cuota local').fill('2.1');
  await edit.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(edit).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'PATCH' && write.path === '/eventos/7' && write.body.cuota_local === 2.1)).toBeTruthy();
  await page.getByRole('button', { name: 'Eliminar' }).click();
  const deletion = page.getByRole('dialog');
  await deletion.getByRole('button', { name: 'Eliminar evento' }).click();
  await expect(deletion).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'DELETE' && write.path === '/eventos/7')).toBeTruthy();
});

test('APOSTADOR añade detalle usando IDs y selección sin enviar cuota calculada', async ({ page }) => {
  const api = await session(page);
  await page.goto('/detalles');
  await page.getByRole('button', { name: 'Añadir detalle', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('ID de apuesta').fill('23');
  await dialog.getByLabel('ID de evento').fill('7');
  await dialog.getByLabel('Selección').selectOption('LOCAL');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes.find(write => write.method === 'POST' && write.path === '/detalles')?.body).toEqual({ id_apuesta: 23, id_evento: 7, seleccion: 'LOCAL' });
});

test('consulta, edita y elimina un detalle de apuesta', async ({ page }) => {
  const api = await session(page);
  await page.goto('/eventos');
  await page.getByRole('button', { name: /Aurora FC contra Atlético Norte: LOCAL/ }).click();
  await page.getByLabel('Créditos a apostar').fill('25');
  await page.getByRole('button', { name: 'Crear borrador', exact: true }).click();
  await page.goto('/detalles');
  await page.getByRole('button', { name: 'Añadir detalle', exact: true }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('ID de apuesta').fill('23');
  await dialog.getByLabel('ID de evento').fill('7');
  await dialog.getByLabel('Selección').selectOption('LOCAL');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog).toHaveCount(0);
  const row = page.locator('tr').filter({ hasText: '#31' });
  await row.getByRole('button', { name: 'Editar' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByLabel('ID de evento').fill('8');
  await dialog.getByLabel('Selección').selectOption('VISITANTE');
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'PATCH' && write.path === '/detalles/31' && write.body.id_evento === 8 && write.body.seleccion === 'VISITANTE')).toBeTruthy();
  await page.locator('tr').filter({ hasText: '#31' }).getByRole('button', { name: 'Eliminar' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Eliminar selección' }).click();
  await expect(dialog).toHaveCount(0);
  expect(api.writes.some(write => write.method === 'DELETE' && write.path === '/detalles/31')).toBeTruthy();
});

test('diálogo administrativo se cierra con Escape sin enviar escrituras', async ({ page }) => {
  const api = await session(page, 'ADMIN');
  await page.goto('/usuarios');
  await page.getByRole('button', { name: 'Crear usuario', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Crear usuario', exact: true })).toBeFocused();
  expect(api.writes).toHaveLength(0);
});

for (const width of [375, 768]) {
  test(`navegación y eventos adaptables a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await session(page, 'ADMIN');
    await page.goto('/eventos');
    await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    const open = page.getByRole('button', { name: 'Abrir navegación' });
    if (await open.isVisible()) await open.click();
    await page.getByRole('link', { name: 'Usuarios', exact: true }).click();
    const usersHeading = page.getByRole('heading', { name: 'Usuarios' });
    await expect(usersHeading).toHaveCount(1);
    await expect(usersHeading).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await page.screenshot({ path: path.resolve(`../docs/evidence/integrante-4-alertas/usuarios-${width}.png`), fullPage: true });
  });
}

for (const viewport of [{width:1280,height:600},{width:390,height:600}]) {
  test(`ADMIN puede cerrar sesión en pantalla ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await session(page, 'ADMIN');
    await page.goto('/');
    if(viewport.width < 900) await page.getByRole('button', {name:'Abrir navegación', exact:true}).click();
    await page.getByRole('button', {name:'Cerrar sesión', exact:true}).click({timeout:5000});
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(()=>sessionStorage.getItem('warebet-session'))).toBeNull();
  });
}

test('registro rechazado conserva el formulario y permite corregir datos', async ({page}) => {
  const api=await mockApi(page);
  api.errors.set('/auth/register',409);
  await page.goto('/registro');
  await page.getByLabel('Nombre').fill('Alex Prueba');
  await page.getByLabel('Correo electrónico').fill('alex@example.test');
  await page.getByLabel('Contraseña').fill('clave-segura');
  await page.getByRole('button',{name:'Crear cuenta',exact:true}).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/registro/);
  await expect(page.getByLabel('Nombre')).toHaveValue('Alex Prueba');
  expect(await page.evaluate(()=>sessionStorage.getItem('warebet-session'))).toBeNull();
});

test('recupera acceso con código y vuelve al login sin iniciar sesión',async({page})=>{
 await mockApi(page);
 const calls:{path:string;body:Record<string,string>}[]=[];
 await page.route('**/api/auth/recovery/*',async route=>{const path=new URL(route.request().url()).pathname;const body=route.request().postDataJSON();calls.push({path,body});await route.fulfill({json:path.endsWith('verify')?{token:'a'.repeat(64)}:path.endsWith('request')?{message:'Si existe recibirás un código.'}:{ok:true}});});
 await page.goto('/login');await page.getByRole('link',{name:'¿Olvidaste tu contraseña?'}).click();
 await page.getByLabel('Correo electrónico').fill('test@example.test');await page.getByRole('button',{name:'Enviar código',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Revisa tu correo.'})).toBeVisible();
 await page.getByLabel('Código de seis dígitos').fill('123456');await page.getByRole('button',{name:'Verificar código'}).click();
 await page.getByLabel(/^Nueva contraseña/).fill('new-password');await page.getByLabel('Confirmar contraseña').fill('not-matching');await page.getByRole('button',{name:'Guardar nueva contraseña'}).click();
 await expect(page.getByRole('alert')).toContainText('no coinciden');expect(calls.filter(c=>c.path.endsWith('reset'))).toHaveLength(0);
 await page.getByLabel('Confirmar contraseña').fill('new-password');await page.getByRole('button',{name:'Guardar nueva contraseña'}).click();
 await expect(page).toHaveURL(/\/login/);await expect(page.getByRole('status').filter({hasText:'Tu contraseña se actualizó.'})).toBeVisible();
 await expect(page.getByLabel('Correo electrónico')).toHaveValue('test@example.test');await expect(page.getByLabel('Contraseña')).toHaveValue('');
 expect(calls[2].body).toEqual({correo:'test@example.test',token:'a'.repeat(64),clave_nueva:'new-password',clave_confirmacion:'new-password'});
 expect(await page.evaluate(()=>sessionStorage.getItem('warebet-session'))).toBeNull();
});
test('recuperación informa SMTP sin configurar sin simular envío',async({page})=>{
 await mockApi(page);await page.route('**/api/auth/recovery/request',route=>route.fulfill({status:503,json:{error:'El envío de recuperación todavía no está configurado.'}}));
 await page.goto('/recuperar');await page.getByLabel('Correo electrónico').fill('test@example.test');await page.getByRole('button',{name:'Enviar código',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('no está configurado');await expect(page.getByRole('heading',{name:'Vuelve a tu juego.'})).toBeVisible();
});
test('código inválido permite reintentar sin cambiar contraseña',async({page})=>{
 await mockApi(page);await page.route('**/api/auth/recovery/request',route=>route.fulfill({status:202,json:{message:'Revisa el correo.'}}));await page.route('**/api/auth/recovery/verify',route=>route.fulfill({status:400,json:{error:'El código es inválido o ha caducado.'}}));
 await page.goto('/recuperar');await page.getByLabel('Correo electrónico').fill('test@example.test');await page.getByRole('button',{name:'Enviar código',exact:true}).click();await page.getByLabel('Código de seis dígitos').fill('123456');await page.getByRole('button',{name:'Verificar código'}).click();await expect(page.getByRole('alert')).toContainText('inválido');await expect(page.getByRole('heading',{name:'Revisa tu correo.'})).toBeVisible();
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

test('muestra la página de ruta inexistente', async ({ page }) => {
  await session(page);
  await page.goto('/ruta-que-no-existe');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver al inicio' })).toBeVisible();
});
