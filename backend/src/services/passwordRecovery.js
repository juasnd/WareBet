const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const mailer = require('./recoveryMailer');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const invalid = () => fail('El código es inválido o ha caducado. Solicita uno nuevo.');
// Single-process store: no schema changes. Restarting the API invalidates all challenges.
function createRecovery({ db = pool, mail = mailer, now = Date.now } = {}) {
  const entries = new Map();
  const hash = value => crypto.createHmac('sha256', process.env.JWT_SECRET).update(value).digest();
  const same = (a, b) => a && b && a.length === b.length && crypto.timingSafeEqual(a, b);
  function prune() { for (const [key, entry] of entries) if (entry.windowUntil <= now()) entries.delete(key); }
  async function request(correo) {
    if (!mail.configured()) throw fail('El envío de recuperación todavía no está configurado. Contacta al administrador.', 503);
    prune();
    let entry = entries.get(correo);
    if (entry && (entry.last + 60000 > now() || entry.requests >= 5)) throw fail('Espera antes de solicitar otro código. Máximo cinco solicitudes por hora.', 429);
    if (!entry && entries.size >= 5000) throw fail('Inténtalo de nuevo más tarde.', 429);
    const codigo = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
    entry = { requests: (entry?.requests || 0) + 1, windowUntil: entry?.windowUntil || now() + 3600000,
      last: now(), expires: now() + 600000, attempts: 0, ready: false, codeHash: hash(`${correo}:${codigo}`) };
    entries.set(correo, entry);
    const result = await db.query('SELECT id_usuario, clave_hash FROM usuarios WHERE lower(correo)=$1 AND activo=true', [correo]);
    const user = result.rows[0];
    if (user) {
      entry.user = user;
      // Delivery is asynchronous to avoid exposing account existence through SMTP timing.
      Promise.resolve().then(() => mail.sendCode(correo, codigo)).then(() => { entry.ready = true; }).catch(() => {
        entry.codeHash = null; entry.ready = false;
        console.error('Recuperación: no se pudo entregar el correo. Revisa SMTP.');
      });
    }
    return { message: 'Si el correo pertenece a una cuenta activa, recibirás un código. Revisa también la carpeta de spam.' };
  }
  function verify(correo, codigo) {
    const entry = entries.get(correo);
    if (!entry || !entry.ready || !entry.codeHash || entry.expires <= now() || entry.attempts >= 5) throw invalid();
    entry.attempts++;
    if (!same(entry.codeHash, hash(`${correo}:${codigo}`))) throw invalid();
    const ticket = crypto.randomBytes(32).toString('hex');
    entry.codeHash = null; entry.ticketHash = hash(ticket); entry.ticketExpires = now() + 300000;
    return { token: ticket };
  }
  async function reset(correo, token, clave) {
    const entry = entries.get(correo);
    if (!entry?.ticketHash || entry.ticketExpires <= now() || !same(entry.ticketHash, hash(token))) throw fail('La autorización ha caducado. Solicita otro código.');
    // Consume synchronously before awaiting bcrypt/SQL; concurrent replays cannot update twice.
    entry.ticketHash = null; entry.ready = false;
    const hashed = await bcrypt.hash(clave, 12);
    const result = await db.query('UPDATE usuarios SET clave_hash=$1, actualizado_en=NOW() WHERE id_usuario=$2 AND clave_hash=$3 AND activo=true RETURNING id_usuario', [hashed, entry.user.id_usuario, entry.user.clave_hash]);
    if (!result.rowCount) throw fail('La cuenta cambió. Solicita otro código.');
    return { ok: true };
  }
  return { request, verify, reset };
}
module.exports = { createRecovery };
