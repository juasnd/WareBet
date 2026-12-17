// Entorno efímero. No se acepta una URL externa ni se usa el lanzador de desarrollo.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomBytes } = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const local = '127.0.0.1';
const secret = () => randomBytes(32).toString('hex');
const password = secret();
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'warebet-'));
const data = path.join(temp, 'pg');
const passwords = path.join(temp, 'pw');
const props = path.join(temp, 'session.properties');
const out = path.join(__dirname, 'runs', Date.now().toString());
fs.mkdirSync(out, { recursive: true });
const save = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2));
const smoke = process.argv.includes('--smoke');
const onlyCheck = process.argv.includes('--check');
const jar = path.join(process.env.JMETER_HOME || '', 'bin', 'ApacheJMeter.jar');
const port = 55482;
const pg = (cmd, args) => execFileSync(cmd, args, { windowsHide: true, stdio: 'inherit' });
let started = false, child, closing = false;

function cleanup() {
  if (closing) return;
  closing = true;
  child?.kill();
  if (started) pg('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
process.on('exit', cleanup);
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));

async function java(args) {
  child = spawn('java', ['-Xms256m', '-Xmx1024m', '-Djava.net.preferIPv4Stack=true',
    '-jar', path.resolve(jar), ...args], { cwd: out, windowsHide: true, stdio: 'inherit' });
  const [code] = await once(child, 'exit');
  child = null;
  assert.equal(code, 0, 'JMeter falló');
}

async function main() {
  console.log('Resultados locales', out);
  if (!onlyCheck) assert(fs.existsSync(jar), 'Define JMETER_HOME en la carpeta de Apache JMeter');
  fs.writeFileSync(passwords, password, { mode: 0o600 });
  pg('initdb', ['-D', data, '-U', 'warebet_lab', '--pwfile', passwords,
    '--auth=scram-sha-256', '--encoding=UTF8', '--locale=C']);
  fs.unlinkSync(passwords);
  pg('pg_ctl', ['-D', data, '-l', path.join(temp, 'postgres.log'),
    '-o', '-h ' + local + ' -p ' + port, '-w', 'start']);
  started = true;
  Object.assign(process.env, {
    DATABASE_URL: 'postgresql://warebet_lab:' + password + '@' + local + ':' + port + '/postgres',
    JWT_SECRET: secret(), JWT_EXPIRES_IN: '1h', NODE_ENV: 'test', CORS_ORIGIN: '*',
    SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '', MAIL_FROM: '', PGSSLMODE: 'disable'
  });
  // El laboratorio ya tiene toda su configuración. No cargar backend/.env.
  require.cache[require.resolve('../src/config/env')] = { loaded: true, exports: {} };
  const { server, pool } = require('../src/app');
  try {
    const { rows: [db] } = await pool.query("SELECT current_setting('server_version') version, inet_server_addr() ip, inet_server_port() port");
    assert.equal(db.ip, local);
    assert.equal(db.port, port);
    await pool.query(fs.readFileSync(path.join(__dirname, 'fixture.sql'), 'utf8'));
    const key = secret();
    await pool.query(`INSERT INTO usuarios(nombre,correo,clave_hash,perfil)
      SELECT 'Prueba '||i, 'vu'||i||'@example.invalid', $1,
      CASE WHEN i=351 THEN 'GESTOR' ELSE 'APOSTADOR' END FROM generate_series(1,355) i`,
      [await bcrypt.hash(key, 12)]);
    const token = id => jwt.sign({ id_usuario: id, perfil: id === 351 ? 'GESTOR' : 'APOSTADOR' },
      process.env.JWT_SECRET, { expiresIn: '1h' });
    fs.writeFileSync(props, Array.from({length: 350}, (_, i) => 'vu' + (i+1) + '=' + token(i+1)).join('\n'));
    server.listen(33082, local);
    await once(server, 'listening');
    const url = 'http://' + local + ':33082';
    const health = await (await fetch(url + '/api/health')).json();
    assert.equal(health.database, 'connected');
    save('entorno.json', { db, health, node: process.version, cpu: os.cpus()[0].model,
      logical: os.cpus().length, ramMiB: Math.round(os.totalmem()/1048576), os: os.version(), pool: pool.options.max });
    if (!onlyCheck) {
      await require('./load')({ java, props, smoke, out, pool, save });
      if (!smoke) execFileSync(process.execPath, [path.join(__dirname, 'summary.js'), out], { stdio: 'inherit' });
    }
    if (!smoke) await require('./concurrency')({ pool, token, url, key, save });
    if (process.argv.includes('--capture')) await require('./capture.mjs').capture(url, key, out);
  } finally {
    server.close();
    server.closeAllConnections();
    await pool.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(cleanup);
