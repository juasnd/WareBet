const { test: base, expect } = require('@playwright/test');

// Shared checks keep every module free of uncaught errors and broken UTF-8 text.
const test = base.extend({
  pageGuards: [async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await use();
    expect(errors, 'sin excepciones JavaScript no controladas').toEqual([]);
    expect(await page.locator('body').innerText(), 'texto sin caracteres de reemplazo por errores UTF-8').not.toContain('\uFFFD');
  }, { auto: true }],
});

const demoEvent = {
  id_evento: 7, deporte: 'Fútbol', competencia: 'Liga de prueba', equipo_local: 'Aurora FC',
  equipo_visitante: 'Atlético Norte', fecha_inicio: '2026-12-20T19:00:00Z',
  cuota_local: '1.85', cuota_empate: '3.20', cuota_visitante: '4.10', estado: 'PROGRAMADO',
  marcador_local: null, marcador_visitante: null, resultado: null,
};

async function mockApi(page, role = 'APOSTADOR') {
  const user = { id_usuario: 11, nombre: 'Alex Prueba', correo: 'alex@example.test', perfil: role,
    opciones_menu: [], saldo_virtual: '1000.00', activo: true };
  const token = `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify({ id_usuario: 11, perfil: role, exp: Math.floor(Date.now() / 1000) + 3600 }))}.test-signature`;
  const bets = [];
  const details = [];
  const writes = [];
  const errors = new Map();
  await page.route('**/socket.io/**', route => route.fulfill({ status: 400, body: 'Socket disabled in mocked E2E' }));
  await page.route('**/api/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');
    const method = req.method();
    const body = req.postDataJSON() || {};
    const json = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (method === 'OPTIONS') return json({});
    if (errors.has(path)) return json({ error: 'Error de prueba: vuelve a intentarlo' }, errors.get(path));
    if (method !== 'GET') writes.push({ method, path, body });
    if (path === '/auth/login') return json({ token, usuario: user });
    if (path === '/auth/register') return json({ ...user, nombre: body.nombre, correo: body.correo }, 201);
    if (path === '/auth/me') return json(Object.assign(user, method === 'PATCH' ? body : {}));
    if (path === '/auth/password') return json({ ok: true });
    if (path === '/menu') {
      const menus = role === 'ADMIN' ? ['dashboard','usuarios','eventos','apuestas','reportes'] : role === 'GESTOR' ? ['dashboard','eventos','apuestas','reportes'] : ['dashboard','eventos','mis-apuestas','perfil'];
      return json({ perfil: role, opciones: menus.map(id => ({ id, visible: true })) });
    }
    if (path === '/health') return json({ status: 'ok', database: 'connected' });
    if (path === '/reportes') return json({ usuarios: '12', usuarios_activos: '10', eventos: '1', eventos_programados: '1', eventos_finalizados: '0', apuestas: '3', apuestas_pendientes: '2', apuestas_ganadas: '1', apuestas_perdidas: '0', creditos_apostados: '200', ganancias_virtuales: '50' });
    if (path === '/eventos') return json(method === 'GET' ? [demoEvent] : { ...demoEvent, ...body }, method === 'POST' ? 201 : 200);
    if (/^\/eventos\/\d+$/.test(path)) return json({ ...demoEvent, ...body });
    if (path === '/usuarios') return json(method === 'GET' ? [user] : { ...user, ...body }, method === 'POST' ? 201 : 200);
    if (/^\/usuarios\/\d+$/.test(path)) return json({ ...user, ...body });
    if (path === '/apuestas' && method === 'GET') return json(bets);
    if (path === '/apuestas' && method === 'POST') {
      const bet = { id_apuesta: 23, id_usuario: 11, tipo: body.tipo, monto: body.monto, cuota_total: '1.85', premio_potencial: Number(body.monto) * 1.85, estado: 'BORRADOR', fecha_creacion: new Date().toISOString() };
      bets.push(bet); return json(bet, 201);
    }
    if (/^\/apuestas\/\d+\/detalles$/.test(path)) return json([{ id_detalle: 31, id_apuesta: 23, id_evento: 7, seleccion: 'LOCAL', cuota_fijada: '1.85', estado: 'PENDIENTE' }]);
    if (/^\/apuestas\/\d+$/.test(path)) {
      const bet = bets[0] || { id_apuesta: 23, id_usuario: 11, tipo: 'SIMPLE', monto: '25', estado: 'BORRADOR' };
      if (body.confirmar) bet.estado = 'PENDIENTE';
      return json(Object.assign(bet, body));
    }
    if (path === '/detalles' && method === 'GET') return json(details);
    if (path === '/detalles' && method === 'POST') {
      const detail = { id_detalle: 31, id_apuesta: body.id_apuesta, id_evento: body.id_evento, seleccion: body.seleccion, cuota_fijada: '1.85', estado: 'PENDIENTE' };
      details.push(detail);
      return json(detail, 201);
    }
    if (/^\/detalles\/\d+$/.test(path)) {
      const id = Number(path.split('/').pop());
      const detail = details.find(item => Number(item.id_detalle) === id) || { id_detalle: id };
      if (method === 'DELETE') {
        const index = details.indexOf(detail);
        if (index >= 0) details.splice(index, 1);
        return json(detail);
      }
      Object.assign(detail, body);
      return json(detail);
    }
    return json({ error: `Endpoint no simulado: ${method} ${path}` }, 404);
  });
  return { user, token, bets, writes, errors };
}

async function session(page, role = 'APOSTADOR') {
  const api = await mockApi(page, role);
  await page.addInitScript(token => sessionStorage.setItem('warebet-session', token), api.token);
  return api;
}


module.exports = { test, expect, mockApi, session, demoEvent };

