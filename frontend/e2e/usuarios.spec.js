const { test, expect, session } = require('./datos-prueba');
const path = require('node:path');

test('ADMIN consulta usuarios y reportes', async ({ page }) => {
  await session(page, 'ADMIN');
  await page.goto('/usuarios');
  await expect(page.getByText('alex@example.test', { exact: true }).first()).toBeVisible();
  await page.goto('/reportes');
  await expect(page.getByRole('heading', { name: 'Reportes' })).toBeVisible();
  await page.screenshot({ path: path.resolve('../docs/evidence/frontend/reportes-admin.png'), fullPage: true });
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


