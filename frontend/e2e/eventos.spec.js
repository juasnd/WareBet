const { test, expect, session } = require('./datos-prueba');
const path = require('node:path');

test('dashboard de apostador carga sin excepciones y permite ir a eventos', async ({ page }) => {
  await session(page);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Eventos deportivos', exact: true })).toBeVisible();
  await page.screenshot({ path: path.resolve('../docs/evidence/frontend/dashboard-apostador.png'), fullPage: true });
  await page.getByRole('link', { name: 'Eventos deportivos', exact: true }).click();
  await expect(page).toHaveURL(/\/eventos/);
});

test('consulta eventos con sesión válida y conserva diseño de escritorio', async ({ page }) => {
  await session(page);
  await page.goto('/eventos');
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
  await expect(page.locator('.event-info').getByText(/Atlético Norte/).first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Endpoint no simulado');
  await page.screenshot({ path: path.resolve('../docs/evidence/frontend/eventos-desktop.png'), fullPage: true });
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

test('error HTTP visible y acción de reintento', async ({ page }) => {
  const api = await session(page);
  api.errors.set('/eventos', 503);
  await page.goto('/eventos');
  await expect(page.getByRole('alert').first()).toBeVisible();
  api.errors.delete('/eventos');
  await page.getByRole('button', { name: /reintentar/i }).click();
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
});

test('eventos se adaptan a móvil sin desbordamiento horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await session(page);
  await page.goto('/eventos');
  await expect(page.locator('.event-info').getByText(/Aurora FC/).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.screenshot({ path: path.resolve('../docs/evidence/frontend/eventos-mobile.png'), fullPage: true });
});

test('lista vacía informa el estado y mantiene navegación utilizable', async ({ page }) => {
  await session(page);
  await page.route('**/api/eventos?*', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/eventos');
  await expect(page.getByText('Todavía no hay registros.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mis apuestas', exact: true })).toBeVisible();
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
    await page.screenshot({ path: path.resolve(`../docs/evidence/frontend/usuarios-${width}.png`), fullPage: true });
  });
}


