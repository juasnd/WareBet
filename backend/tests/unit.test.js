// Pruebas de configuración: menús por perfil y filtrado de campos.
// Unificadas en Jest para que el informe de cobertura incluya todas las pruebas
// (antes corrían con node:test fuera del mismo informe).
const { menus, permissions } = require('../src/config/permissions');
const { fields } = require('../src/utils/sql');

test('el menú base no eleva privilegios del apostador', () => {
  expect(menus.APOSTADOR).toEqual(['dashboard', 'eventos', 'mis-apuestas', 'perfil']);
  expect(permissions['usuarios:write'].includes('APOSTADOR')).toBe(false);
});

test('el filtrado de campos excluye columnas desconocidas', () => {
  expect(fields('eventos', { deporte: 'Fútbol', sql: 'DROP TABLE usuarios' })).toEqual({ deporte: 'Fútbol' });
});
