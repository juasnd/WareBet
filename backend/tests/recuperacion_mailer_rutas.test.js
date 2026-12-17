// Pruebas del mailer de recuperación (con nodemailer simulado) y de la ruta
// HTTP de recuperación ejecutada a través de la app completa: flujo
// request -> verify -> reset, validaciones de entrada y errores del backend.
// El mailer guarda el transporte en caché a nivel de módulo, por lo que el
// mock de sendMail es compartido: todo transporte creado apunta al mismo doble.
// PostgreSQL simulado: no accede a la base de datos real.
jest.mock('../src/config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn() },
  query: jest.fn(),
  inspectSchema: jest.fn()
}));

const mockSendMail = jest.fn();
jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({ sendMail: mockSendMail }))
}));

const request = require('supertest');
const nodemailer = require('nodemailer');
const mailer = require('../src/services/recoveryMailer');
const { createRecovery } = require('../src/services/passwordRecovery');
const { pool } = require('../src/config/db');
const { app } = require('../src/app');

const SMTP = {
  SMTP_HOST: 'smtp.test',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_USER: 'api@warebet.test',
  SMTP_PASS: 'secreto-de-prueba',
  MAIL_FROM: 'WareBet <no-reply@warebet.test>'
};

const flush = () => new Promise(resolve => setImmediate(resolve));
const ruta = paso => `/api/auth/recovery/${paso}`;
const extraerCodigo = () => mockSendMail.mock.calls.at(-1)?.[0].text.match(/\b\d{6}\b/)?.[0];

beforeEach(() => {
  jest.clearAllMocks();
  mockSendMail.mockReset().mockResolvedValue({ accepted: ['destino@example.test'] });
  Object.assign(process.env, SMTP);
  pool.query.mockResolvedValue({ rows: [{ id_usuario: 8, clave_hash: 'hash-previo' }], rowCount: 1 });
});

afterEach(() => {
  for (const clave of Object.keys(SMTP)) delete process.env[clave];
});

describe('RecoveryMailer - configuración y envío', () => {
  test('sin variables SMTP no está configurado y el envío falla sin crear transporte', async () => {
    for (const clave of Object.keys(SMTP)) delete process.env[clave];
    expect(mailer.configured()).toBe(false);
    await expect(mailer.sendCode('a@example.test', '123456')).rejects.toThrow('SMTP_NOT_CONFIGURED');
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  test('con las cuatro variables está configurado', () => {
    expect(mailer.configured()).toBe(true);
  });

  test('sendCode crea el transporte con el puerto por defecto cuando SMTP_PORT falta y envía el código', async () => {
    process.env.SMTP_PORT = ''; // sin puerto: Number('') cae al default 587
    await mailer.sendCode('destino@example.test', '987654');
    const opciones = nodemailer.createTransport.mock.calls[0][0];
    expect(opciones.host).toBe('smtp.test');
    expect(opciones.port).toBe(587); 
    expect(opciones.secure).toBe(false);
    expect(opciones.requireTLS).toBe(true);
    expect(opciones.auth).toEqual({ user: 'api@warebet.test', pass: 'secreto-de-prueba' });
    const mensaje = mockSendMail.mock.calls.at(-1)[0];
    expect(mensaje.from).toBe(SMTP.MAIL_FROM);
    expect(mensaje.to).toBe('destino@example.test');
    expect(mensaje.text).toContain('987654');
    expect(mensaje.subject).toMatch(/código de recuperación/i);
  });

  test('el segundo envío reutiliza el transporte existente (no crea otro)', async () => {
    const antes = nodemailer.createTransport.mock.calls.length;
    await mailer.sendCode('a@example.test', '111111');
    const intermedio = nodemailer.createTransport.mock.calls.length;
    await mailer.sendCode('b@example.test', '222222');
    expect(nodemailer.createTransport.mock.calls.length - intermedio).toBe(0);
    expect(intermedio - antes).toBeLessThanOrEqual(1);
  });

  test('si el servidor rechaza el correo se lanza SMTP_REJECTED', async () => {
    mockSendMail.mockResolvedValueOnce({ accepted: [] });
    await expect(mailer.sendCode('a@example.test', '123456')).rejects.toThrow('SMTP_REJECTED');
  });

  test('si el envío falla el error se propaga para que el servicio lo registre', async () => {
    mockSendMail.mockRejectedValueOnce(new Error('red caída'));
    await expect(mailer.sendCode('a@example.test', '123456')).rejects.toThrow('red caída');
  });

  test('con SMTP_SECURE=true el transporte usa TLS implícito', async () => {
    process.env.SMTP_SECURE = 'true';
    let mailerTls, nodemailerTls;
    jest.isolateModules(() => { // módulo fresco: la caché de transporte no existe aún
      nodemailerTls = require('nodemailer');
      mailerTls = require('../src/services/recoveryMailer');
    });
    await mailerTls.sendCode('tls@example.test', '123456');
    const opciones = nodemailerTls.createTransport.mock.calls.at(-1)[0];
    expect(opciones.secure).toBe(true);
    expect(opciones.requireTLS).toBe(false);
  });
});

describe('Ruta de recuperación - flujo completo y validaciones', () => {
  test('flujo real: request entrega código por correo, verify entrega ticket, reset cambia clave', async () => {
    const pedido = await request(app).post(ruta('request')).send({ correo: 'flujo@example.test' });
    expect(pedido.status).toBe(202);
    expect(pedido.body).toEqual({ message: expect.stringMatching(/recibirás un código/i) });
    await flush();
    const codigo = extraerCodigo();
    expect(codigo).toMatch(/^\d{6}$/);

    const verificado = await request(app).post(ruta('verify')).send({ correo: 'flujo@example.test', codigo });
    expect(verificado.status).toBe(200);
    expect(verificado.body.token).toMatch(/^[a-f0-9]{64}$/);

    const cambiado = await request(app).post(ruta('reset')).send({
      correo: 'flujo@example.test', token: verificado.body.token,
      clave_nueva: 'nueva-clave-123', clave_confirmacion: 'nueva-clave-123'
    });
    expect(cambiado.status).toBe(200);
    expect(cambiado.body).toEqual({ ok: true });
  });

  test('paso desconocido responde 404', async () => {
    const r = await request(app).post(ruta('otros')).send({ correo: 'a@example.test' });
    expect(r.status).toBe(404);
  });

  test('correo inválido responde 400 sin consultar la base', async () => {
    const r = await request(app).post(ruta('request')).send({ correo: 'no-es-correo' });
    expect(r.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('verify con código de formato inválido responde 400', async () => {
    const r = await request(app).post(ruta('verify')).send({ correo: 'a@example.test', codigo: '12ab56' });
    expect(r.status).toBe(400);
  });

  test('verify con código incorrecto responde 400 sin entregar ticket', async () => {
    await request(app).post(ruta('request')).send({ correo: 'equivocado@example.test' });
    await flush();
    const codigo = extraerCodigo();
    const equivocado = codigo === '000000' ? '111111' : '000000';
    const r = await request(app).post(ruta('verify')).send({ correo: 'equivocado@example.test', codigo: equivocado });
    expect(r.status).toBe(400);
    expect(r.body.token).toBeUndefined();
  });

  test('reset con token de formato inválido responde 400', async () => {
    const r = await request(app).post(ruta('reset')).send({
      correo: 'a@example.test', token: 'no-hex', clave_nueva: 'nueva-clave-123', clave_confirmacion: 'nueva-clave-123'
    });
    expect(r.status).toBe(400);
  });

  test('reset con clave demasiado corta responde 400', async () => {
    const r = await request(app).post(ruta('reset')).send({
      correo: 'a@example.test', token: 'a'.repeat(64), clave_nueva: 'corta', clave_confirmacion: 'corta'
    });
    expect(r.status).toBe(400);
  });

  test('reset con confirmación distinta responde 400', async () => {
    const r = await request(app).post(ruta('reset')).send({
      correo: 'a@example.test', token: 'a'.repeat(64), clave_nueva: 'nueva-clave-123', clave_confirmacion: 'distinta-456'
    });
    expect(r.status).toBe(400);
  });

  test('sin SMTP configurado el pedido responde 503 con mensaje claro', async () => {
    delete process.env.SMTP_HOST;
    const r = await request(app).post(ruta('request')).send({ correo: 'sin-smtp@example.test' });
    expect(r.status).toBe(503);
    expect(r.body.error).toMatch(/envío de recuperación/i);
  });

  test('si la cuenta cambió durante el proceso el reset se rechaza', async () => {
    await request(app).post(ruta('request')).send({ correo: 'movida@example.test' });
    await flush();
    const { token } = (await request(app).post(ruta('verify')).send({
      correo: 'movida@example.test', codigo: extraerCodigo()
    })).body;
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 }); // la fila ya no coincide
    const r = await request(app).post(ruta('reset')).send({
      correo: 'movida@example.test', token, clave_nueva: 'nueva-clave-123', clave_confirmacion: 'nueva-clave-123'
    });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/cuenta cambió/i);
  });

  test('un error inesperado de la base responde 500 genérico sin detalles internos', async () => {
    pool.query.mockRejectedValue(new Error('detalle interno del driver'));
    const r = await request(app).post(ruta('request')).send({ correo: 'fallo@example.test' });
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body)).not.toContain('detalle interno del driver');
    expect(r.body.error).toMatch(/no se pudo completar/i);
  });
});

describe('Servicio de recuperación - capacidad y depuración (con dependencias inyectadas)', () => {
  test('un desafío vencido se depura y la cuenta puede solicitar otro código', async () => {
    let tiempo = 1000000;
    const bd = { query: jest.fn().mockResolvedValue({ rows: [{ id_usuario: 3, clave_hash: 'h' }], rowCount: 1 }) };
    const enviar = jest.fn().mockResolvedValue(undefined);
    const svc = createRecovery({ db: bd, mail: { configured: () => true, sendCode: enviar }, now: () => tiempo });
    for (let i = 0; i < 5; i++) { // cinco solicitudes, el máximo por hora
      await svc.request('ventana@example.test');
      tiempo += 61000; // supera el enfriamiento de 60 s entre solicitudes
    }
    await expect(svc.request('ventana@example.test')).rejects.toMatchObject({ status: 429 });
    tiempo = 1000000 + 3600001; // vence la ventana de una hora
    await svc.request('ventana@example.test'); // prune elimina el desafío vencido
    expect(enviar).toHaveBeenCalledTimes(6);
  });

  test('el registro de desafíos limita la memoria a 5000 entradas concurrentes', async () => {
    const bd = { query: jest.fn().mockResolvedValue({ rows: [{ id_usuario: 3, clave_hash: 'h' }], rowCount: 1 }) };
    const svc = createRecovery({ db: bd, mail: { configured: () => true, sendCode: jest.fn() }, now: () => 1000000 });
    await svc.request('inicial@example.test');
    for (let i = 1; i <= 4999; i++) await svc.request(`lluvia${i}@example.test`);
    await expect(svc.request('final@example.test')).rejects.toMatchObject({ status: 429 });
  });
});
