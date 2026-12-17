// Prueba de configuración CORS de app.js: cubre los caminos que solo se ejecutan
// cuando CORS_ORIGIN no está definido. Se asigna la cadena vacía ANTES de
// importar la app; dotenv no sobreescribe variables ya presentes en el entorno,
// por lo que la app arranca en el escenario "sin CORS_ORIGIN".
// PostgreSQL simulado: no accede a la base de datos real.
process.env.CORS_ORIGIN = '';

jest.mock('../src/config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
  query: jest.fn(),
  inspectSchema: jest.fn()
}));

const request = require('supertest');
const { query } = require('../src/config/db');
const { app } = require('../src/app');

beforeEach(() => {
  query.mockResolvedValue({ rows: [{ '?column?': 1 }], rowCount: 1 });
});

test('sin CORS_ORIGIN, el CORS HTTP refleja el origen de la petición y health responde 200', async () => {
  const r = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
  expect(r.status).toBe(200);
  expect(r.body).toEqual({ status: 'ok', database: 'connected' });
  // Con origin:true, cors() refleja el Origin recibido en lugar de enviar *.
  expect(r.headers['access-control-allow-origin']).toBe('http://localhost:5173');
});
