const { test, expect, session } = require('./datos-prueba');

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


