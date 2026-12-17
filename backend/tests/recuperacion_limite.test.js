// Prueba del limitador de la ruta de recuperación: máximo 20 peticiones por IP
// cada 15 minutos. Va en archivo aparte para tener un limitador en cero
// (Jest crea un registro de módulos nuevo por archivo de prueba).
// PostgreSQL simulado: no accede a la base de datos real.
jest.mock('../src/config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
  query: jest.fn(),
  inspectSchema: jest.fn()
}));

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const request = require('supertest');
const nodemailer = require('nodemailer');
const { pool } = require('../src/config/db');
const { app } = require('../src/app');

beforeEach(() => {
  jest.clearAllMocks();
  process.env.SMTP_HOST = 'smtp.test';
  process.env.SMTP_USER = 'api@warebet.test';
  process.env.SMTP_PASS = 'secreto-de-prueba';
  process.env.MAIL_FROM = 'WareBet <no-reply@warebet.test>';
  nodemailer.createTransport.mockReturnValue({ sendMail: jest.fn().mockResolvedValue({ accepted: ['x'] }) });
  pool.query.mockResolvedValue({ rows: [{ id_usuario: 8, clave_hash: 'hash-previo' }], rowCount: 1 });
});

afterEach(() => {
  for (const clave of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM']) delete process.env[clave];
});

test('la petición número 21 recibe 429 y las primeras veinte pasan', async () => {
  const estados = [];
  for (let i = 0; i < 21; i++) {
    const r = await request(app).post('/api/auth/recovery/request')
      .send({ correo: `usuario${i}@example.test` });
    estados.push(r.status);
    if (r.status === 429) expect(r.body.error).toMatch(/demasiados intentos/i);
  }
  expect(estados.slice(0, 20)).toEqual(Array(20).fill(202));
  expect(estados[20]).toBe(429);
});
