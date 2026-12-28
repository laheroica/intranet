/** @jest-environment node */
const athlon = require('../api/athlon');

const llamar = async (req) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(t) { this.cuerpo = JSON.parse(t); } };
  await athlon({ headers: { host: 'intranet.castresana.com.ar', 'content-type': 'application/json' }, ...req }, res);
  return res;
};
const respuesta = (status, datos, cookies = []) => ({ status, ok: status < 400, json: async () => datos, headers: { getSetCookie: () => cookies } });
beforeEach(() => { global.fetch = jest.fn(); });

test('guarda la sesión en una cookie que la página no puede leer', async () => {
  global.fetch.mockResolvedValue(respuesta(200, {}, ['csrftoken=x; Path=/', 'sessionid=abc123; HttpOnly; Path=/']));
  const r = await llamar({ method: 'POST', body: { accion: 'entrar', usuario: 'u', clave: 'c' } });
  expect(r.statusCode).toBe(200);
  expect(r.headers['Set-Cookie']).toMatch(/^athlon_sesion=abc123;.*HttpOnly; SameSite=Strict;.*Secure$/);
  expect(r.cuerpo).toEqual({ ok: true });
  global.fetch.mockResolvedValue(respuesta(401, {}));
  expect((await llamar({ method: 'POST', body: { accion: 'entrar', usuario: 'u', clave: 'mala' } })).cuerpo).toEqual({ error: 'credenciales' });
});

test('devuelve solo totales, sin sueldos ni gastos', async () => {
  global.fetch.mockResolvedValue(respuesta(200, {
    series: [{ mes_key: '2026-12', recaudado: 9, pagadores: 3, nuevos: 1, g_profes: 777, balance: 1, pag_107: 2, rec_107: 6, pag_24: 1, rec_24: 3, pag_general: 0, g_profes_107: 777 }],
    snapshot: { por_disciplina: [{ disciplina: 'CF', cant: 3 }], ticket_ultimo_mes: 1 },
  }));
  const r = await llamar({ method: 'GET', headers: { host: 'x', cookie: 'a=1; athlon_sesion=abc123' } });
  expect(global.fetch.mock.calls[0][1].headers.Cookie).toBe('sessionid=abc123');
  expect(JSON.stringify(r.cuerpo)).not.toMatch(/777|profes|balance/);
  expect(r.cuerpo.meses[0].sedes.map(s => [s.codigo, s.alumnos, s.recaudado]).sort()).toEqual([['107', 2, 6], ['24', 1, 3]]);
});

test('sin sesión avisa que hay que conectarse y no consulta', async () => {
  expect((await llamar({ method: 'GET' })).statusCode).toBe(401);
  expect(global.fetch).not.toHaveBeenCalled();
});
