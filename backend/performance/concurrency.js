const assert = require('node:assert/strict');

// Cuentas y eventos reservados, fuera de los datos de la escalera de JMeter.
module.exports = async function concurrency({ pool, token, url, key, save }) {
  const results = {};
  const manager = 351;
  async function api(user, method, path, body, expected = [200]) {
    const response = await fetch(url + '/api/' + path, {
      method, signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token(user) },
      body: JSON.stringify(body)
    });
    assert(expected.includes(response.status), method + ' ' + path + ' HTTP ' + response.status);
    return { code: response.status, body: await response.json() };
  }
  const many = (n, fn) => Promise.all(Array.from({length:n}, (_, i) => fn(i)));
  const draft = async (user, event, monto) => (await api(user, 'POST', 'apuestas', {
    tipo: 'SIMPLE', monto, selecciones: [{ id_evento: event, seleccion: 'LOCAL' }]
  }, [201])).body.id_apuesta;
  const confirm = (user, id) => api(user, 'PATCH', 'apuestas/' + id, { confirmar: true }, [200, 409]);
  const edit = (event, body) => api(manager, 'PATCH', 'eventos/' + event, body);
  const row = async (sql, id) => (await pool.query(sql, [id])).rows[0];
  const balance = async id => Number((await row('SELECT saldo_virtual FROM usuarios WHERE id_usuario=$1', id)).saldo_virtual);
  function record(name, info) {
    results[name] = info;
    save('concurrencia.json', results);
    console.log(name, info);
  }

  const login = await api(352, 'POST', 'auth/login', { correo: 'vu352@example.invalid', clave: key });
  assert(login.body.token && login.body.usuario.id_usuario === 352);

  const bet = await draft(352, 91, 100);
  const repeated = await many(20, () => confirm(352, bet));
  const accepted = repeated.filter(r => r.code === 200).length;
  const after = await balance(352);
  record('confirmacion_repetida', { aceptadas: accepted, conflictos: 20-accepted, saldo: after });
  assert.equal(accepted, 1);
  assert.equal(after, 900);

  const closed = await many(10, () => edit(91, { estado: 'FINALIZADO', marcador_local: 2, marcador_visitante: 1 }));
  const processed = closed.reduce((n, r) => n + r.body.liquidacion.procesadas, 0);
  const state = await row('SELECT a.estado, d.estado detalle FROM apuestas a JOIN detalle_apuestas d USING(id_apuesta) WHERE a.id_apuesta=$1', bet);
  const paid = await balance(352);
  record('liquidacion_repetida', { cierres: closed.length, procesadas: processed, ...state, saldo: paid });
  assert.equal(processed, 1);
  assert.equal(paid, 1100);
  assert.deepEqual(state, { estado: 'GANADA', detalle: 'ACERTADA' });

  const ids = await many(10, () => draft(353, 92, 300));
  const confirmations = await Promise.all(ids.map(id => confirm(353, id)));
  const charged = confirmations.filter(r => r.code === 200).length;
  const left = await balance(353);
  record('saldo_compartido', { aceptadas: charged, conflictos: ids.length-charged, saldo: left });
  assert.equal(charged, 3);
  assert.equal(left, 100);

  const changes = await many(12, i => Promise.all([
    edit(93, { cuota_local: 3+i }), draft(354, 93, 10)
  ]));
  const drafts = changes.map(([, id]) => id);
  const { rows } = await pool.query(`SELECT cuota_fijada::int cuota,
    cuota_fijada=cuota_total AND premio_potencial=monto*cuota_fijada AS consistente
    FROM detalle_apuestas JOIN apuestas USING(id_apuesta) WHERE id_apuesta=ANY($1::int[])`, [drafts]);
  const quotes = [...new Set(rows.map(r => r.cuota))];
  const valid = rows.filter(r => r.consistente && r.cuota >= 2 && r.cuota <= 14).length;
  record('cambios_de_cuota', { cambios: changes.length, borradores: drafts.length, coherentes: valid, cuotas: quotes });
  assert.equal(valid, 12);

  // Sonda de negocio independiente. Guardar también los defectos reproducibles.
  const late = await draft(355, 94, 50);
  await edit(94, { estado: 'CANCELADO' });
  const lateResult = await many(10, () => confirm(355, late));
  const lateAccepted = lateResult.filter(r => r.code === 200).length;
  const final = await row('SELECT estado FROM apuestas WHERE id_apuesta=$1', late);
  const endBalance = await balance(355);
  const ok = lateAccepted === 0 && final.estado === 'BORRADOR' && endBalance === 1000;
  record('confirmar_tras_cancelacion', { intentos: 10, aceptadas: lateAccepted, ...final, saldo: endBalance, conforme: ok });
  if (!ok) {
    console.warn('Hallazgo: se confirmó una apuesta después de cancelar el evento');
    if (process.argv.includes('--strict')) process.exitCode = 1;
  }
};
