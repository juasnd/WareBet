// Pruebas unitarias de tolerancia a fallas del servicio de apuestas.
// Cubren los retornos anticipados de syncBetTotalsFromDetalles: ante respuestas
// anómalas de la base de datos (un agregado sin filas o una fila de apuesta sin
// identificador), el servicio no debe ejecutar un UPDATE con datos inválidos y
// debe confirmar la transacción limpia. PostgreSQL simulado: no accede a la BD real.
jest.mock('../src/config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
  query: jest.fn(),
  inspectSchema: jest.fn()
}));

const { pool } = require('../src/config/db');
const betting = require('../src/services/bettingService');

// Cliente simulado que responde según el tipo de consulta recibida.
function crearCliente({ apuestas, evento, detalle, recuento }) {
  const client = { query: jest.fn(), release: jest.fn() };
  client.query.mockImplementation(async sql => {
    if (sql.startsWith('SELECT * FROM apuestas')) return { rows: apuestas };
    if (sql.startsWith('SELECT * FROM eventos_deportivos')) return { rows: evento };
    if (sql.startsWith('SELECT d.*')) return { rows: detalle }; // JOIN detalle+apuesta (changeDetail)
    if (sql.startsWith('SELECT * FROM detalle_apuestas WHERE id_apuesta=$1 AND id_evento')) return { rows: detalle };
    if (sql.startsWith('SELECT count(*)::int')) return recuento;
    return { rows: [], rowCount: 0 };
  });
  pool.connect.mockResolvedValue(client);
  return client;
}

const eventoDisponible = [{ id_evento: 2, estado: 'PROGRAMADO', cuota_local: 1.9 }];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Preferencia por los valores existentes de la apuesta', () => {
  test('editar un borrador sin indicar monto conserva el monto original', async () => {
    const client = crearCliente({
      apuestas: [{ id_apuesta: 5, id_usuario: 7, monto: 10, cuota_total: 1.9, estado: 'BORRADOR' }],
      evento: eventoDisponible,
      detalle: [],
      recuento: { rows: [{ n: 1, total: 1.9 }] }
    });
    await betting.updateDraft(7, 5, {}); // sin monto ni selecciones
    const update = client.query.mock.calls.find(([sql]) => sql.startsWith('UPDATE apuestas SET monto'));
    expect(update[1]).toEqual([10, 1.9, 19, 5]); // monto conservado, premio recalculado
    expect(client.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(true);
  });

  test('cambiar solo el evento de un detalle conserva la selección original', async () => {
    const client = crearCliente({
      apuestas: [],
      evento: [{ id_evento: 3, estado: 'PROGRAMADO', cuota_local: 2.1 }],
      detalle: [{ id_detalle: 9, id_apuesta: 5, id_evento: 2, seleccion: 'LOCAL', id_usuario: 7, tipo: 'SIMPLE', apuesta_estado: 'BORRADOR' }],
      recuento: { rows: [{ n: 1, total: 2.1 }] }
    });
    await betting.mutateDetail(7, 'APOSTADOR', 9, { id_evento: 3 }, 'update');
    const update = client.query.mock.calls.find(([sql]) => sql.startsWith('UPDATE detalle_apuestas SET id_evento'));
    expect(update[1]).toEqual([3, 'LOCAL', 2.1, 9]); // nuevo evento, misma selección
    expect(client.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(true);
  });
});

describe('Tolerancia a fallas al sincronizar totales de la apuesta', () => {
  test('si el recálculo no devuelve filas, no actualiza totales y confirma igual', async () => {
    const client = crearCliente({
      apuestas: [{ id_apuesta: 5, id_usuario: 7, estado: 'BORRADOR' }],
      evento: eventoDisponible,
      detalle: [{ id_detalle: 9, id_apuesta: 5 }],
      recuento: { rows: [] } // anomalía: un agregado real siempre devuelve una fila
    });
    const resultado = await betting.mutateDetail(7, 'APOSTADOR', null,
      { id_apuesta: 5, id_evento: 2, seleccion: 'LOCAL' }, 'create');
    expect(resultado).toEqual({ id_detalle: 9, id_apuesta: 5 });
    expect(client.query.mock.calls.some(([sql]) => sql.startsWith('UPDATE apuestas SET cuota_total'))).toBe(false);
    expect(client.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(true);
    expect(client.query.mock.calls.some(([sql]) => sql === 'ROLLBACK')).toBe(false);
  });

  test('si la fila de apuesta no trae identificador, se omite el recálculo completo', async () => {
    const client = crearCliente({
      apuestas: [{ estado: 'BORRADOR' }], // fila corrupta: sin id_apuesta
      evento: eventoDisponible,
      detalle: [{ id_detalle: 10 }],
      recuento: { rows: [{ n: 1, total: 1.9 }] }
    });
    const resultado = await betting.mutateDetail(3, 'GESTOR', null,
      { id_evento: 2, seleccion: 'LOCAL' }, 'create');
    expect(resultado).toEqual({ id_detalle: 10 });
    // Sin betId no se llega a consultar el recuento de detalles.
    expect(client.query.mock.calls.some(([sql]) => sql.startsWith('SELECT count(*)::int'))).toBe(false);
    expect(client.query.mock.calls.some(([sql]) => sql.startsWith('UPDATE apuestas SET cuota_total'))).toBe(false);
    expect(client.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(true);
    expect(client.query.mock.calls.some(([sql]) => sql === 'ROLLBACK')).toBe(false);
  });
});
