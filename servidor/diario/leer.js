// Baja los canales RSS y el texto de las notas. Títulos, fechas, medios y enlaces salen
// siempre de acá: la IA nunca los escribe.
const crypto = require("crypto");
const { XMLParser } = require("fast-xml-parser");

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", processEntities: { maxTotalExpansions: 100000, maxExpandedLength: 5000000 }, htmlEntities: true });
const AGENTE = { "User-Agent": "Mozilla/5.0 (compatible; LectorRSS/1.0)" };
const TOPE = 6 * 1024 * 1024;

const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const crudo = (x) => (x == null ? "" : typeof x === "object" ? String(x["#text"] ?? "") : String(x));

const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", mdash: "—", ndash: "–" };
const desarmar = (t) => t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (todo, e) => {
  if (e[0] !== "#") return ENTIDADES[e.toLowerCase()] ?? todo;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
});
const limpiar = (html) => desarmar(desarmar(crudo(html)).replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// Misma nota con distinto rastreador = misma dirección.
function direccion(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return "";
    [...u.searchParams.keys()].filter(k => /^(utm_|fbclid|gclid|ref$|cmp$|src$)/i.test(k)).forEach(k => u.searchParams.delete(k));
    u.hash = "";
    return u.toString();
  } catch { return ""; }
}
const clave = (url) => crypto.createHash("sha256").update(url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")).digest("hex").slice(0, 16);

const imagenSegura = (url) => { const u = direccion(desarmar(crudo(url))); return u.startsWith("https://") ? u : ""; };
function imagenDe(i) {
  const medios = [...lista(i["media:content"]), ...lista(i["media:group"]).flatMap(g => lista(g["media:content"])), ...lista(i["media:thumbnail"]), ...lista(i.enclosure)];
  const m = medios.find(x => x?.["@url"] && !/video|audio/.test(`${x["@type"] || ""}${x["@medium"] || ""}`));
  return m ? imagenSegura(m["@url"]) : "";
}

// Alcanza con contar palabras muy comunes de cada idioma.
function idiomaDe(texto) {
  const veces = (r) => (` ${texto.toLowerCase()} `.match(r) || []).length;
  const es = veces(/ (el|la|los|las|de|del|que|en|y|una|con|por|para|se)(?= )/g), en = veces(/ (the|of|and|to|in|is|for|with|on|that|are|its|how)(?= )/g);
  return es >= en ? "es" : "en";
}

function leerCanal(texto, fuente) {
  const d = xml.parse(texto);
  const items = [...lista(d.rss?.channel?.item), ...lista(d.feed?.entry), ...lista(d["rdf:RDF"]?.item)];
  return items.map(i => {
    const enlace = lista(i.link).find(l => typeof l !== "object" || !l["@rel"] || l["@rel"] === "alternate");
    const url = direccion(desarmar(typeof enlace === "object" ? enlace["@href"] || crudo(enlace) : crudo(enlace)).trim());
    const fecha = Date.parse(crudo(i.pubDate || i.published || i["dc:date"] || i.updated));
    const cuerpo = limpiar(i["content:encoded"] || i.content);
    return {
      id: url && clave(url), url, fecha, titulo: limpiar(i.title), extracto: limpiar(i.description || i.summary).slice(0, 400) || cuerpo.slice(0, 400),
      cuerpo, imagen: imagenDe(i), autor: limpiar(lista(i["dc:creator"] || i.author?.name || i.author)[0]).slice(0, 120),
      idioma: idiomaDe(`${limpiar(i.title)} ${limpiar(i.description || i.summary)}`), medio: fuente.medio, categoria: fuente.categoria, naturaleza: fuente.naturaleza,
    };
  }).filter(i => i.url && i.titulo && Number.isFinite(i.fecha));
}

async function bajar(url, ms, reintentos = 0) {
  try { return await bajarUnaVez(url, ms); }
  catch (e) { if (!reintentos || /respondió 4/.test(e.message)) throw e; return bajar(url, ms, reintentos - 1); }
}
async function bajarUnaVez(url, ms) {
  const r = await fetch(url, { headers: AGENTE, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`respondió ${r.status}`);
  if (Number(r.headers.get("content-length")) > TOPE) throw new Error("demasiado grande");
  return (await r.text()).slice(0, TOPE);
}

async function leerFuentes(fuentes) {
  const caidas = [];
  const partes = await Promise.all(fuentes.map(async f => {
    try {
      const notas = leerCanal(await bajar(f.url, 12000, 1), f);
      if (!notas.length) throw new Error("vino vacío");
      return notas;
    } catch (e) { caidas.push({ medio: f.medio, motivo: String(e.message).slice(0, 120) }); return []; }
  }));
  return { notas: partes.flat(), caidas };
}

const meta = (html, nombre) => {
  const etiqueta = (html.match(/<meta\b[^>]*>/gi) || []).find(m => new RegExp(`(property|name)=["']${nombre}["']`, "i").test(m));
  return etiqueta ? /content=(["'])([\s\S]*?)\1/i.exec(etiqueta)?.[2] || "" : "";
};

function textoDeNota(html) {
  const sin = html.replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|figure)\b[\s\S]*?<\/\1>/gi, " ");
  const bloque = (t) => (sin.match(new RegExp(`<${t}\\b[\\s\\S]*?</${t}>`, "gi")) || []).sort((a, b) => b.length - a.length)[0];
  const parrafos = (t) => (t?.match(/<(p|h2|h3|li)\b[^>]*>[\s\S]*?<\/\1>/gi) || []).map(limpiar).filter(p => p.length > 40).join("\n");
  return [bloque("article"), bloque("main"), sin].map(parrafos).find(t => t.length > 600) || "";
}

const mismaWeb = (url, original) => { try { return url && new URL(url).hostname.replace(/^www\./, "") === new URL(original).hostname.replace(/^www\./, "") ? url : ""; } catch { return ""; } };

// Texto completo si se puede; si la página no deja, lo que haya venido en el RSS.
async function leerNota(nota) {
  let texto = "", imagen = nota.imagen, canonica = "", publicada = NaN;
  try {
    const html = await bajar(nota.url, 12000);
    texto = textoDeNota(html);
    imagen = imagen || imagenSegura(meta(html, "og:image"));
    canonica = mismaWeb(direccion(desarmar(/<link\b[^>]*rel=["']canonical["'][^>]*>/i.exec(html)?.[0].match(/href=["']([^"']+)/i)?.[1] || "")), nota.url);
    publicada = Date.parse(meta(html, "article:published_time") || /"datePublished"\s*:\s*"([^"]+)"/.exec(html)?.[1]);
  } catch { /* queda lo del RSS */ }
  const mejor = [texto, nota.cuerpo || "", nota.extracto].sort((a, b) => b.length - a.length)[0];
  return { texto: mejor.slice(0, 9000), imagen, canonica: canonica || nota.url, publicada };
}

module.exports = { idiomaDe, leerCanal, leerFuentes, leerNota, textoDeNota, direccion, clave };
