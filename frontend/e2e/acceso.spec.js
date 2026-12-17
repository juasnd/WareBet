const { test, expect, mockApi, session } = require('./datos-prueba');

test('descarta un token expirado antes de mostrar datos protegidos', async ({ page }) => {
  await mockApi(page);
  const expired = `${btoa('{}')}.${btoa(JSON.stringify({ exp: 1 }))}.invalid`;
  await page.addInitScript(token => sessionStorage.setItem('warebet-session', token), expired);
  await page.goto('/eventos');
  await expect(page).toHaveURL(/\/login/);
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

test('401 invalida la sesión', async ({ page }) => {
  const api = await session(page);
  api.errors.set('/eventos', 401);
  await page.goto('/eventos');
  await expect(page).toHaveURL(/\/login/);
});

test('diálogo administrativo se cierra con Escape sin enviar escrituras', async ({ page }) => {
  const api = await session(page, 'ADMIN');
  await page.goto('/usuarios');
  await page.getByRole('button', { name: 'Crear usuario' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Crear usuario' })).toBeFocused();
  expect(api.writes).toHaveLength(0);
});

for (const viewport of [{ width: 1280, height: 600 }, { width: 390, height: 600 }]) {
  test(`ADMIN puede cerrar sesión en pantalla ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await session(page, 'ADMIN');
    await page.goto('/');
    if (viewport.width < 900) await page.getByRole('button', { name: 'Abrir navegación', exact: true }).click();
    await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click({ timeout: 5000 });
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => sessionStorage.getItem('warebet-session'))).toBeNull();
  });
}

test('muestra la página de ruta inexistente', async ({ page }) => {
  await session(page);
  await page.goto('/ruta-que-no-existe');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver al inicio' })).toBeVisible();
});


