// Actualiza el diario. Lo llama el reloj de Vercel (GET, ver "crons" en vercel.json) o el
// botón del panel (POST, solo admin). Las noticias se leen directo de Firestore, no de acá.
const crypto = require("crypto");
const { actualizar } = require("../servidor/diario/motor");
const { crearIA } = require("../servidor/diario/ia");
const almacenFirestore = require("../servidor/diario/almacenFirestore");
const { completarAjustes } = require("../servidor/reglas");
const { apiKey } = require("../servidor/diario/firebaseConfig");

const ADMIN = "admin@intranet.castresana.com.ar";
const ESPERA_MS = 10 * 60 * 1000; // entre dos actualizaciones a mano, para no molestar a los medios

function esElReloj(req) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return false;
  const huella = (t) => crypto.createHash("sha256").update(t).digest();
  return crypto.timingSafeEqual(huella(req.headers.authorization || ""), huella(`Bearer ${secreto}`));
}

async function esAdmin(req) {
  const idToken = /^Bearer (.+)$/.exec(req.headers.authorization || "")?.[1];
  if (!idToken) return false;
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }),
  });
  return r.ok && (await r.json()).users?.[0]?.email === ADMIN;
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const responder = (codigo, datos) => { res.statusCode = codigo; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(datos)); };
  try {
    const aMano = req.method === "POST";
    if (!aMano && req.method !== "GET") return responder(405, { error: "pedido" });
    if (!(aMano ? await esAdmin(req) : esElReloj(req))) return responder(401, { error: "permiso" });
    if (!process.env.DIARIO_USUARIO || !process.env.DIARIO_CLAVE) return responder(503, { error: "configuracion" });
    const almacen = await almacenFirestore();
    if (aMano && Date.now() - ((await almacen.estado()).ultima || 0) < ESPERA_MS) return responder(200, { reciente: true });
    const ajustes = completarAjustes(await almacen.ajustes());
    const hora = (new Date().getUTCHours() + 21) % 24; // Argentina, UTC-3 todo el año
    if (!aMano && !ajustes.horas.includes(hora)) return responder(200, { salteada: true });
    // Sin clave o con la IA apagada en Ajustes, sale la versión gratis.
    const ia = process.env.ANTHROPIC_API_KEY && ajustes.usarIA ? crearIA({ modelo: ajustes.modelo }) : null;
    return responder(200, await actualizar({ almacen, ia, origen: aMano ? "manual" : "automatica" }));
  } catch (e) {
    console.error("diario:", e.message);
    return responder(502, { error: "actualizacion" });
  }
};
