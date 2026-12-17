// Pruebas unitarias puras del controlador de autenticación.
// Llaman a las funciones directamente con req/res/next simulados para cubrir
// las ramas defensivas que la validación HTTP de app.js impide alcanzar por
// Supertest (cuerpos incompletos, perfiles desconocidos, opciones corruptas).
// PostgreSQL simulado: no accede a la base de datos real.
jest.mock('../src/config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
  query: jest.fn(),
  inspectSchema: jest.fn()
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
  ...jest.requireActual('jsonwebtoken'),
  sign: jest.fn()
}));

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool, query } = require('../src/config/db');
const { menus } = require('../src/config/permissions');
const controller = require('../src/controllers/authController');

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

// res simulado que encadena status().json() como el objeto real de Express.
function crearRes() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}

beforeEach(() => {
  jest.clearAllMocks();
  bcrypt.hash.mockResolvedValue('hash-generado');
  bcrypt.compare.mockResolvedValue(true);
  jwt.sign.mockReturnValue('jwt-firmado');
  query.mockResolvedValue({ rows: [], rowCount: 0 });
  pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
});

describe('AuthController - ramas defensivas de registro y sesión', () => {
  test('register sin correo inserta cadena vacía y no expone clave_hash', async () => {
    query.mockResolvedValue({ rows: [usuario], rowCount: 1 });
    const req = { body: { nombre: 'Sin Correo', clave: 'clave-segura-123' } };
    const res = crearRes();
    const next = jest.fn();
    await controller.register(req, res, next);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(query.mock.calls[0][1]).toContain('');
    expect(res.json.mock.calls[0][0]).not.toHaveProperty('clave_hash');
  });

  test('login con usuario inexistente responde 401 sin consultar bcrypt', async () => {
    pool.query.mockResolvedValue({ rows: [] });
    const req = { body: { correo: 'fantasma@example.com', clave: 'cualquiera' } };
    const res = crearRes();
    const next = jest.fn();
    await controller.login(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Correo o contraseña incorrectos' });
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  test('login con cuenta desactivada responde 401 sin consultar bcrypt', async () => {
    pool.query.mockResolvedValue({ rows: [{ ...usuario, activo: false }] });
    const req = { body: { correo: 'ana@example.com', clave: 'clave-correcta' } };
    const res = crearRes();
    const next = jest.fn();
    await controller.login(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  test('login sin correo en el body aplica el valor por defecto y firma el token', async () => {
    pool.query.mockResolvedValue({ rows: [usuario] });
    const req = { body: { clave: 'clave-correcta' } };
    const res = crearRes();
    const next = jest.fn();
    await controller.login(req, res, next);
    expect(res.json.mock.calls[0][0].token).toBe('jwt-firmado');
    expect(res.json.mock.calls[0][0].usuario).not.toHaveProperty('clave_hash');
  });

  test('login sin contraseña compara cadena vacía y responde 401', async () => {
    pool.query.mockResolvedValue({ rows: [usuario] });
    bcrypt.compare.mockResolvedValue(false);
    const req = { body: { correo: 'ana@example.com' } };
    const res = crearRes();
    const next = jest.fn();
    await controller.login(req, res, next);
    expect(bcrypt.compare).toHaveBeenCalledWith('', 'hash-secreto');
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe('AuthController - menú con datos inesperados', () => {
  test('perfil desconocido devuelve lista de opciones vacía', async () => {
    query.mockResolvedValue({ rows: [{ ...usuario, perfil: 'FANTASMA' }], rowCount: 1 });
    const req = { user: { id_usuario: 7 } };
    const res = crearRes();
    const next = jest.fn();
    await controller.menu(req, res, next);
    expect(res.json).toHaveBeenCalledWith({ perfil: 'FANTASMA', opciones: [] });
  });

  test('opciones_menu corrupto (no lista) no rompe y muestra el menú base completo', async () => {
    query.mockResolvedValue({ rows: [{ ...usuario, opciones_menu: null }], rowCount: 1 });
    const req = { user: { id_usuario: 7 } };
    const res = crearRes();
    const next = jest.fn();
    await controller.menu(req, res, next);
    const body = res.json.mock.calls[0][0];
    expect(body.opciones).toHaveLength(menus.APOSTADOR.length);
    expect(body.opciones.every(opcion => opcion.visible)).toBe(true);
  });
});

describe('AuthController - cambio de contraseña y transacción', () => {
  test('cambio sin contraseña actual hace rollback y responde 400', async () => {
    const client = {
      query: jest.fn().mockResolvedValue({ rows: [{ ...usuario }], rowCount: 1 }),
      release: jest.fn()
    };
    pool.connect.mockResolvedValue(client);
    bcrypt.compare.mockResolvedValue(false);
    const req = { body: { clave_nueva: 'nueva-clave-123' }, user: { id_usuario: 7 } };
    const res = crearRes();
    const next = jest.fn();
    await controller.changePassword(req, res, next);
    expect(bcrypt.compare).toHaveBeenCalledWith('', 'hash-secreto');
    expect(res.status).toHaveBeenCalledWith(400);
    expect(client.query.mock.calls.some(([sql]) => sql === 'ROLLBACK')).toBe(true);
    expect(client.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(false);
    expect(client.release).toHaveBeenCalled();
  });
});
