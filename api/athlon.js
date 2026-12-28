// Puente con Sistathlon, para que el panel muestre facturación y alumnos.
// Entra con el usuario propio de Athlon y guarda la sesión en una cookie que la
// página no puede leer. Solo devuelve totales: nunca sueldos ni datos de alumnos.
const BASE = "https://sistathlon.castresana.com.ar/api";
const COOKIE = "athlon_sesion";
const DURACION = 7 * 24 * 60 * 60; // lo mismo que dura la sesión en Sistathlon

const cookie = (req, valor, segundos) => {
  const local = /^localhost(:|$)/.test(req.headers.host || "");
  return `${COOKIE}=${valor}; Path=/api/athlon; HttpOnly; SameSite=Strict; Max-Age=${segundos}${local ? "" : "; Secure"}`;
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const responder = (codigo, datos) => { res.statusCode = codigo; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(datos)); };
  try {
    if (req.method === "POST") {
      if (!/^application\/json/.test(req.headers["content-type"] || "")) return responder(415, { error: "formato" });
      const { accion, usuario, clave } = req.body || {};
      if (accion === "salir") {
        res.setHeader("Set-Cookie", cookie(req, "", 0));
        return responder(200, { ok: true });
      }
      if (accion !== "entrar" || typeof usuario !== "string" || typeof clave !== "string") return responder(400, { error: "pedido" });
      const r = await fetch(`${BASE}/auth/login/`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: usuario, password: clave }),
      });
      if (r.status === 400 || r.status === 401 || r.status === 403) return responder(401, { error: "credenciales" });
      const sesion = r.headers.getSetCookie().map(c => /^sessionid=([^;]+)/.exec(c)?.[1]).find(Boolean);
      if (!r.ok || !sesion) return responder(502, { error: "athlon" });
      res.setHeader("Set-Cookie", cookie(req, sesion, DURACION));
      return responder(200, { ok: true });
    }

    const sesion = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9]+)`).exec(req.headers.cookie || "")?.[1];
    if (!sesion) return responder(401, { error: "sesion" });
    const r = await fetch(`${BASE}/reportes/anual/?meses=24`, { headers: { Cookie: `sessionid=${sesion}` } });
    if (r.status === 401 || r.status === 403) return responder(401, { error: "sesion" });
    if (!r.ok) return responder(502, { error: "athlon" });
    const { series, snapshot } = await r.json();
    return responder(200, {
      meses: series.map(s => ({
        mes: s.mes_key, recaudado: s.recaudado, alumnos: s.pagadores, nuevos: s.nuevos,
        sedes: Object.keys(s).filter(k => /^pag_(?!general$)/.test(k)).map(k => {
          const codigo = k.slice(4);
          return { codigo, alumnos: s[k], recaudado: s[`rec_${codigo}`] };
        }),
      })),
      disciplinas: snapshot.por_disciplina,
    });
  } catch {
    return responder(502, { error: "conexion" });
  }
};
