// Analiza el CSV estándar de JMeter. También se puede volver a ejecutar sobre el ZIP extraído.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const folder = path.resolve(process.argv[2]);
const read = name => fs.readFileSync(path.join(folder, name), 'utf8');
const telemetry = JSON.parse(read('telemetria.json'));
const stats = JSON.parse(read('html/statistics.json'));
const [header, ...lines] = read('resultados.jtl').trim().split(/\r?\n/);
assert(header.startsWith('timeStamp,elapsed,label,responseCode,responseMessage,threadName,dataType,success,'));
assert.equal(lines.length, stats.Total.sampleCount);
const groups = new Map();
for (const line of lines) {
  const [start, elapsed, label, code, , thread, , success, , , , active] =
    line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
  const name = thread.split(' ')[0];
  if (!groups.has(name)) groups.set(name, []);
  groups.get(name).push({ time: +start, ms: +elapsed, label, code, active: +active, ok: success === 'true' });
}
const round = n => +n.toFixed(2);
const avg = a => round(a.reduce((n, x) => n+x, 0)/a.length);
const max = a => a.reduce((n, v) => Math.max(n,v), 0);
function summarize(samples, seconds) {
  const sorted = samples.map(r => r.ms).sort((a,b) => a-b);
  const pct = p => sorted[Math.ceil(p * sorted.length / 100)-1];
  return { n: sorted.length, errors: samples.filter(r => !r.ok).length,
    rps: round(sorted.length/seconds), mean: avg(sorted), p50: pct(50), p95: pct(95),
    p99: pct(99), max: sorted.at(-1) };
}

// Una ventana estadística demasiado pequeña sesga los percentiles del tablero.
const all = [...groups.values()].flat();
const global = summarize(all, 1);
assert(Math.abs(global.p95 - stats.Total.pct2ResTime) <= 1,
  'Verifica la ventana estadística del HTML de JMeter');
const result = [];
for (const [stage, samples] of groups) {
  const first = samples.reduce((t, r) => Math.min(t,r.time), Infinity);
  const end = max(samples.map(r => r.time+r.ms));
  // Ventana interior de 13 s. Se excluyen la rampa y el cierre del grupo.
  const stable = r => r.time >= first+5000 && r.time < first+18000;
  const middle = samples.filter(stable);
  const server = telemetry.filter(stable);
  const labels = [...new Set(samples.map(r => r.label))].sort();
  const vu = Number(stage.split('-')[1]);
  const full = summarize(samples, (end-first)/1000);
  assert.equal(max(samples.map(r => r.active)), vu, 'No se alcanzó la concurrencia prevista');
  assert(middle.length && server.length, 'Usa una ejecución completa');
  result.push({ stage, vu, ...full, codes: Object.fromEntries([...new Set(samples.map(r => r.code))]
    .map(code => [code, samples.filter(r => r.code === code).length])),
    stable: { ...summarize(middle, 13), minActive: Math.min(...middle.map(r => r.active)),
      avgWaiting: avg(server.map(r => r.waiting)), maxWaiting: max(server.map(r => r.waiting)),
      avgBusy: avg(server.map(r => r.connections-r.idle)), avgCpuMs: avg(server.map(r => r.cpuMs)),
      maxLoopMs: max(server.map(r => r.loopMaxMs)) },
    endpoints: Object.fromEntries(labels.map(label => [label,
      summarize(middle.filter(r => r.label === label), 13)])) });
}
assert.equal(result.length, 7);
console.table(result.map(({ stage, stable }) => ({stage,...stable})));
fs.writeFileSync(path.join(folder, 'resumen.json'), JSON.stringify(result, null, 2));
if (result.some(r => r.errors)) process.exitCode = 1;
