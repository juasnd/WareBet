const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { monitorEventLoopDelay } = require('node:perf_hooks');
const stages = [5, 20, 50, 100, 200, 350, 20];

module.exports = async function load({ java, props, smoke, out, pool, save }) {
  const plan = fs.readFileSync(path.join(__dirname, 'warebet.jmx'), 'utf8');
  const [start, group, end] = plan.split('<!-- etapa -->');
  const groups = (smoke ? [2, 4] : stages).map((users, i) => group
    .replaceAll('E01-005', 'E0' + (i+1) + '-' + String(users).padStart(3, '0'))
    .replaceAll('127.10.', '127.' + (10+i) + '.')
    .replace('num_threads">5<', 'num_threads">' + users + '<')
    .replace('duration">22<', 'duration">' + (smoke ? 5 : 22) + '<')
    .replace('ramp_time">4<', 'ramp_time">' + (smoke ? 1 : 4) + '<'));
  for (const [i, xml] of groups.entries()) {
    const sources = [...xml.matchAll(/ipSource">([^<]+)/g)];
    assert.equal(sources.length, 7);
    assert(sources.every(m => m[1].startsWith('127.' + (10+i) + '.')));
  }
  fs.writeFileSync(path.join(out, 'escalera.jmx'), start + groups.join('') + end);
  for (let i=1; i<=350; i++) fs.appendFileSync(props, '\nip' + i + '=' + Math.floor(i/250) + '.' + (1+i%250));

  const metrics = [];
  const lag = monitorEventLoopDelay({ resolution: 10 });
  lag.enable();
  let cpu = process.cpuUsage();
  const timer = setInterval(() => {
    const delta = process.cpuUsage(cpu);
    cpu = process.cpuUsage();
    metrics.push({ time: Date.now(), cpuMs: Math.round((delta.user+delta.system)/1000),
      loopMaxMs: Math.round(lag.max/1e6), connections: pool.totalCount,
      idle: pool.idleCount, waiting: pool.waitingCount });
    lag.reset();
  }, 1000);
  try {
    await java(['-n', '-t', 'escalera.jmx', '-q', props, '-l', 'resultados.jtl',
      '-j', 'jmeter.log', '-Jsummariser.interval=10', '-Jjmeter.reportgenerator.overall_granularity=1000',
      '-Jjmeter.reportgenerator.statistic_window=250000',
      '-e', '-o', 'html']);
  } finally {
    clearInterval(timer);
    lag.disable();
    save('telemetria.json', metrics);
  }
  const { rows: [audit] } = await pool.query(`WITH cuentas AS (
      SELECT id_usuario, sum(monto) FILTER (WHERE estado='PENDIENTE') debitado
      FROM apuestas GROUP BY id_usuario
    ) SELECT (SELECT count(*) FROM apuestas WHERE estado='PENDIENTE')::int pendientes,
      (SELECT count(*) FROM apuestas WHERE estado='BORRADOR')::int borradores,
      (SELECT count(*) FROM apuestas a WHERE (SELECT count(*) FROM detalle_apuestas d
         WHERE d.id_apuesta=a.id_apuesta AND d.cuota_fijada=2)<>1)::int detalles_incorrectos,
      count(*) FILTER (WHERE saldo_virtual<>1000-coalesce(debitado,0))::int saldos_incorrectos
      FROM usuarios LEFT JOIN cuentas USING(id_usuario)`);
  save('auditoria.json', audit);
  console.log(audit);
  assert(fs.existsSync(path.join(out, 'html', 'statistics.json')));
  assert(audit.pendientes > 0);
  assert.equal(audit.saldos_incorrectos + audit.detalles_incorrectos, 0);
  const { Total, '04 Borrador': drafts, '05 Confirmar': confirmed } =
    JSON.parse(fs.readFileSync(path.join(out, 'html', 'statistics.json')));
  assert.equal(Total.errorCount, 0, 'Revisa HTTP y aserciones en el JTL');
  assert.equal(audit.pendientes, confirmed.sampleCount);
  assert.equal(audit.pendientes + audit.borradores, drafts.sampleCount);
};
