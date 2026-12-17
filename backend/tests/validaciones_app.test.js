// Pruebas de integración (Supertest) para las validaciones y guardas de app.js
// que no estaban cubiertas: validación del cambio de contraseña, paginación por
// defecto, guarda de propiedad sobre usuarios y valores por defecto en POST/PATCH.
// PostgreSQL simulado: no accede a la base de datos real.
jest.mock('../src/config/db', () => ({
  pool: {
    connect: jest.fn(),
    query: jest.fn()
  },
  query: jest.fn(),
  inspectSchema: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
  ...jest.requireActual('jsonwebtoken'),
  verify: jest.fn(),
  sign: jest.fn()
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { pool, query } = require('../src/config/db');
const { app } = require('../src/app');

const usuario = {
  id_usuario: 7,
  nombre: 'Ana Pérez',
  correo: 'ana@example.com',
  clave_hash: 'hash-secreto',
  perfil: 'APOSTADOR',
  opciones_menu: [],
  saldo_virtual: 1000,
  activo: true
};

function autenticar(perfil = 'ADMIN', id_usuario = 1) {
  jwt.verify.mockReturnValue({ id_usuario, perfil });
}

function conToken(ruta) {
  return ruta.set('Authorization', 'Bearer token-pruebas');
}

beforeEach(() => {
  jest.clearAllMocks();
  autenticar();
  jwt.sign.mockReturnValue('jwt-firmado');
  bcrypt.hash.mockResolvedValue('hash-generado');
  bcrypt.compare.mockResolvedValue(true);
  query.mockResolvedValue({ rows: [], rowCount: 0 });
  pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
});

describe('Validaciones del cambio de contraseña', () => {
  test('sin contraseñas en el body responde 400 y no abre transacción', async () => {
    const r = await conToken(request(app).patch('/api/auth/password')).send({});
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/contraseña actual y nueva/i);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  test('con contraseña nueva demasiado corta responde 400', async () => {
    const r = await conToken(request(app).patch('/api/auth/password'))
      .send({ clave_actual: 'actual-123', clave_nueva: 'corta' });
    expect(r.status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
  });
});

describe('Listado de apuestas del apostador', () => {
  test('sin parámetros de paginación usa los valores por defecto', async () => {
    autenticar('APOSTADOR', 7);
    const r = await conToken(request(app).get('/api/apuestas'));
    expect(r.status).toBe(200);
    // Primera llamada: crud.list con [LIMIT, OFFSET] por defecto (100, 0).
    expect(query.mock.calls[0][1]).toEqual([100, 0]);
    // Segunda llamada: consulta filtrada por dueño con la misma paginación.
    expect(query.mock.calls[1][1]).toEqual([7, 100, 0]);
  });
});

describe('Guarda de propiedad sobre usuarios', () => {
  test('un apostador es rechazado con 403 antes de llegar a la guarda de dueño', async () => {
    // La autorización por permisos (solo ADMIN tiene usuarios:read) bloquea la
    // petición antes; la guarda de 404 por dueño queda como defensa en profundidad.
    autenticar('APOSTADOR', 7);
    const r = await conToken(request(app).get('/api/usuarios/9'));
    expect(r.status).toBe(403);
  });

  test('un administrador consulta cualquier usuario y la respuesta oculta la clave_hash', async () => {
    query.mockResolvedValue({ rows: [usuario], rowCount: 1 });
    const r = await conToken(request(app).get('/api/usuarios/7'));
    expect(r.status).toBe(200);
    expect(r.body).not.toHaveProperty('clave_hash');
  });
});

describe('Valores por defecto al administrar usuarios', () => {
  test('crear usuario sin perfil lo registra como APOSTADOR con saldo inicial', async () => {
    query.mockResolvedValue({ rows: [{ ...usuario, id_usuario: 20, correo: 'nuevo@example.com' }], rowCount: 1 });
    const r = await conToken(request(app).post('/api/usuarios'))
      .send({ nombre: 'Nuevo Usuario', correo: 'nuevo@example.com', clave: 'clave-segura-123' });
    expect(r.status).toBe(201);
    expect(r.body.perfil).toBe('APOSTADOR');
    expect(r.body.saldo_virtual).toBe(1000);
    expect(r.body).not.toHaveProperty('clave_hash');
    // opciones_menu inexistente se normaliza a lista vacía serializada.
    expect(query.mock.calls.some(([, params]) => params.includes('[]'))).toBe(true);
  });

  test('cambiar la clave de un usuario la almacena hasheada y no la devuelve', async () => {
    query.mockResolvedValue({ rows: [{ ...usuario, clave_hash: 'hash-generado' }], rowCount: 1 });
    const r = await conToken(request(app).patch('/api/usuarios/7')).send({ clave: 'otra-clave-456' });
    expect(bcrypt.hash).toHaveBeenCalledWith('otra-clave-456', 12);
    expect(r.status).toBe(200);
    expect(r.body).not.toHaveProperty('clave_hash');
    expect(r.body).not.toHaveProperty('clave');
  });

  test('crear usuario con opciones_menu como lista la serializa tal cual', async () => {
    query.mockResolvedValue({ rows: [{ ...usuario, id_usuario: 21 }], rowCount: 1 });
    const r = await conToken(request(app).post('/api/usuarios'))
      .send({ nombre: 'Con Menú', correo: 'menu@example.com', clave: 'clave-segura-123', opciones_menu: ['dashboard', 'eventos'] });
    expect(r.status).toBe(201);
    expect(query.mock.calls.some(([, params]) => params.includes('["dashboard","eventos"]'))).toBe(true);
  });

  test('crear usuario con perfil GESTOR no asigna saldo virtual de apostador', async () => {
    query.mockResolvedValue({ rows: [{ id_usuario: 22, nombre: 'Gestora', correo: 'gestora@example.com', perfil: 'GESTOR' }], rowCount: 1 });
    const r = await conToken(request(app).post('/api/usuarios'))
      .send({ nombre: 'Gestora', correo: 'gestora@example.com', clave: 'clave-segura-123', perfil: 'GESTOR' });
    expect(r.status).toBe(201);
    expect(r.body.perfil).toBe('GESTOR');
    // La fila que la app intenta insertar no incluye saldo_virtual: ese valor
    // solo se asigna cuando el perfil es APOSTADOR.
    const insert = query.mock.calls.find(([sql]) => sql.startsWith('INSERT'));
    expect(insert[1]).not.toContain(1000);
  });

  test('actualizar un usuario sin clave no invoca el hash', async () => {
    query.mockResolvedValue({ rows: [{ ...usuario }], rowCount: 1 });
    const r = await conToken(request(app).patch('/api/usuarios/7')).send({ nombre: 'Ana Actualizada' });
    expect(r.status).toBe(200);
    expect(bcrypt.hash).not.toHaveBeenCalled();
  });
});
