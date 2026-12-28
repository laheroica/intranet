// Reglas del diario que comparten el servidor y la pantalla: ajustes, puntaje, estados,
// gustos y portada. Sin red ni base de datos.
const HORA = 36e5;

const SECCIONES = [
  { id: "ia", nombre: "IA y tecnología", cupo: 10 },
  { id: "fitness", nombre: "Fitness y gimnasios", cupo: 5 },
  { id: "gastronomia", nombre: "Gastronomía y entretenimiento", cupo: 5 },
];
const TIPOS = {
  importante: "Noticia importante", novedad_menor: "Novedad menor", tendencia: "Tendencia emergente", oportunidad: "Oportunidad de negocio",
  herramienta: "Para usar ya", investigacion: "Investigación científica", opinion: "Opinión o predicción",
};
const NATURALEZAS = { periodismo: "Nota periodística", empresa: "Comunicado de la propia organización", cientifico: "Estudio científico", comercial: "Contenido comercial" };
const ESTADOS = { pendiente: "Pendiente", leida: "Leída", guardada: "Guardada", descartada: "Descartada" };
const CRITERIOS = {
  aplicabilidad: "Aplicabilidad práctica y comercial", impacto: "Importancia e impacto", confiabilidad: "Confiabilidad de la fuente",
  actualidad: "Actualidad", innovacion: "Innovación y potencial",
};
const HORARIOS = [0, 4, 8, 12, 16, 20]; // hora argentina; los mismos que "crons" en vercel.json

const DEFECTO = {
  categorias: { ia: { activa: true, cupo: 10 }, fitness: { activa: true, cupo: 5 }, gastronomia: { activa: true, cupo: 5 } },
  horas: HORARIOS, prioritarias: [], excluidas: [], fuentesExtra: [], fuentesApagadas: [],
  pesos: { aplicabilidad: 30, impacto: 25, confiabilidad: 20, actualidad: 15, innovacion: 10 },
  aprender: true, gustosDesde: 0,
  usarIA: false, modelo: "", topeUsd: 5,
};

const numero = (n, min, max, siNo) => (n === "" || n == null || !Number.isFinite(Number(n)) ? siNo : Math.min(max, Math.max(min, Number(n))));
const textos = (l) => (Array.isArray(l) ? l : []).map(t => String(t).trim()).filter(Boolean);

// Lo guardado puede estar incompleto o ser viejo: siempre se completa con lo normal.
function completarAjustes(a) {
  const d = a || {}, categorias = {}, pesos = {};
  SECCIONES.forEach(s => {
    const c = (d.categorias || {})[s.id] || {};
    categorias[s.id] = { activa: c.activa !== false, cupo: Math.round(numero(c.cupo, 1, 30, s.cupo)) };
  });
  Object.keys(DEFECTO.pesos).forEach(k => { pesos[k] = numero((d.pesos || {})[k], 0, 100, DEFECTO.pesos[k]); });
  const suma = Object.keys(pesos).reduce((t, k) => t + pesos[k], 0);
  return {
    categorias, pesos: suma ? pesos : DEFECTO.pesos,
    horas: Array.isArray(d.horas) ? HORARIOS.filter(h => d.horas.includes(h)) : HORARIOS,
    prioritarias: textos(d.prioritarias), excluidas: textos(d.excluidas),
    fuentesExtra: (Array.isArray(d.fuentesExtra) ? d.fuentesExtra : []).filter(f => f && f.url && f.medio && categorias[f.categoria]),
    fuentesApagadas: textos(d.fuentesApagadas),
    aprender: d.aprender !== false, gustosDesde: Number(d.gustosDesde) || 0,
    usarIA: d.usarIA === true, modelo: String(d.modelo || ""), topeUsd: numero(d.topeUsd, 0, 500, DEFECTO.topeUsd),
  };
}

const plano = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Palabra entera, sin importar tildes ni mayúsculas ("bar" no aparece en "barato"; el plural sí).
function contiene(texto, palabra) {
  const p = plano(palabra).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return !!p && new RegExp("(^|[^a-z0-9])" + p + "(s|es)?(?![a-z0-9])").test(plano(texto));
}
const todoElTexto = (n) => [n.titulo, n.tituloOriginal, n.bajada, n.extracto, n.medio].concat(n.etiquetas || [], n.resumen || [], n.puntos || []).join(" ");

// ---- Puntaje 0 a 100 con los cinco criterios ----
const frescura = (horas) => (horas <= 24 ? 100 : horas <= 72 ? 60 : horas <= 168 ? 30 : 0);
const acotar = (n) => Math.min(100, Math.max(0, Number(n) || 0));
const SIN_ACTUALIDAD = ["aplicabilidad", "impacto", "confiabilidad", "innovacion"];

function promedio(puntajes, pesos, criterios) {
  const peso = criterios.reduce((t, k) => t + pesos[k], 0);
  return peso ? criterios.reduce((t, k) => t + pesos[k] * acotar(puntajes[k]), 0) / peso : 0;
}
const calidad = (puntajes, pesos) => Math.round(promedio(puntajes || {}, pesos || DEFECTO.pesos, SIN_ACTUALIDAD));
const puntajeDe = (n, ahora, pesos) => Math.round(promedio(
  Object.assign({}, n.puntajes, { actualidad: frescura((ahora - n.fecha) / HORA) }), pesos || DEFECTO.pesos, Object.keys(DEFECTO.pesos)));

// ---- Gustos: lo que guarda, abre y descarta ----
// Cada marca trae medio, categoría y etiquetas de la noticia, así no hace falta releerlas.
function gustosDe(marcas, ajustes) {
  const g = { etiquetas: {}, medios: {}, categorias: {}, marcas: 0 };
  if (!ajustes.aprender) return g;
  marcas.filter(m => (m.cambiada || 0) > ajustes.gustosDesde).forEach(m => {
    const valor = m.estado === "guardada" ? 1 : m.estado === "descartada" ? -0.7 : m.estado === "leida" ? 0.4 : 0;
    if (!valor) return;
    g.marcas++;
    const sumar = (donde, k) => { if (k) donde[k] = (donde[k] || 0) + valor; };
    (m.etiquetas || []).forEach(e => sumar(g.etiquetas, plano(e)));
    sumar(g.medios, m.medio); sumar(g.categorias, m.categoria);
  });
  return g;
}
// Se necesitan varias señales para mover algo: descartar una nota no condena su tema.
const suave = (v) => (v || 0) / (Math.abs(v || 0) + 3);
const TOPE_GUSTO = 12;
function ajusteGusto(n, gustos) {
  if (!gustos || !gustos.marcas) return 0;
  const et = (n.etiquetas || []).map(e => suave(gustos.etiquetas[plano(e)]));
  const tema = et.length ? et.reduce((a, b) => a + b, 0) / et.length : 0;
  return Math.round(TOPE_GUSTO * (0.65 * tema + 0.35 * suave(gustos.medios[n.medio])));
}
const relevancia = (n, ahora, ajustes, gustos) => {
  const extra = ajustes.prioritarias.some(p => contiene(todoElTexto(n), p)) ? 8 : 0;
  return Math.max(0, Math.min(100, puntajeDe(n, ahora, ajustes.pesos) + ajusteGusto(n, gustos) + extra));
};
const masClaros = (mapa, signo, cuantos) => Object.keys(mapa).filter(k => mapa[k] * signo >= 1).sort((a, b) => (mapa[b] - mapa[a]) * signo).slice(0, cuantos);

// ---- Portada ----
// Primero lo de las últimas 24 horas; si no llena el cupo, suma hasta 3 y 7 días. Uno de cada
// cinco lugares se elige sin mirar los gustos, para que sigan entrando temas nuevos.
function armarPortada(noticias, estadoDe, ajustes, gustos, ahora) {
  return SECCIONES.filter(s => ajustes.categorias[s.id].activa).map(s => {
    const cupo = ajustes.categorias[s.id].cupo, libres = Math.floor(cupo / 5);
    const posibles = noticias.filter(n => n.categoria === s.id && estadoDe(n.id) !== "descartada" && !ajustes.excluidas.some(p => contiene(todoElTexto(n), p)));
    const conGusto = (n) => relevancia(n, ahora, ajustes, gustos), sinGusto = (n) => relevancia(n, ahora, ajustes, null);
    let elegidas = [];
    [[-Infinity, 24], [24, 72], [72, 168]].forEach(t => {
      const lugar = cupo - elegidas.length;
      const tramo = posibles.filter(n => { const h = (ahora - n.fecha) / HORA; return h > t[0] && h <= t[1]; });
      const porGusto = tramo.slice().sort((a, b) => conGusto(b) - conGusto(a)).slice(0, Math.max(0, lugar - (tramo.length > lugar ? libres : 0)));
      const resto = tramo.filter(n => !porGusto.includes(n)).sort((a, b) => sinGusto(b) - sinGusto(a)).slice(0, lugar - porGusto.length);
      elegidas = elegidas.concat(porGusto, resto);
    });
    return Object.assign({}, s, { cupo, noticias: elegidas.sort((a, b) => conGusto(b) - conGusto(a) || b.fecha - a.fecha) });
  });
}

// ---- Novedades: buscador y filtros ----
function filtrar(noticias, f, estadoDe) {
  const palabras = plano(f.texto).split(/\s+/).filter(Boolean);
  return noticias.filter(n => {
    if (f.categoria && n.categoria !== f.categoria) return false;
    if (f.medio && n.medio !== f.medio) return false;
    if (f.etiqueta && !(n.etiquetas || []).some(e => plano(e) === plano(f.etiqueta))) return false;
    if (f.estado && estadoDe(n.id) !== f.estado) return false;
    if (f.desde && n.fecha < f.desde) return false;
    if (f.hasta && n.fecha > f.hasta) return false;
    const donde = plano(f.soloTitulo ? n.titulo + " " + (n.tituloOriginal || "") : todoElTexto(n));
    return palabras.every(p => donde.includes(p));
  });
}

function relacionadas(noticias, nota, estadoDe) {
  const propias = (nota.etiquetas || []).map(plano);
  return noticias.filter(n => n.id !== nota.id && estadoDe(n.id) !== "descartada")
    .map(n => ({ n, comunes: (n.etiquetas || []).filter(e => propias.includes(plano(e))).length }))
    .filter(x => x.comunes).sort((a, b) => b.comunes - a.comunes || b.n.fecha - a.n.fecha).slice(0, 3).map(x => x.n);
}

// Dos títulos que cuentan lo mismo comparten casi todas sus palabras importantes.
const VACIAS = "para como este esta estos estas desde hasta sobre entre donde cuando with from that this your their what will have into after more than they about".split(" ");
const palabrasDe = (t) => plano(t).split(/[^a-z0-9]+/).filter((p, i, l) => (p.length > 3 || /\d/.test(p)) && !VACIAS.includes(p) && l.indexOf(p) === i);
function parecido(a, b) {
  const x = palabrasDe(a), y = palabrasDe(b);
  if (x.length < 3 || y.length < 3) return plano(a).replace(/[^a-z0-9]+/g, " ").trim() === plano(b).replace(/[^a-z0-9]+/g, " ").trim() ? 1 : 0;
  const comunes = x.filter(p => y.includes(p)).length;
  return comunes / (x.length + y.length - comunes);
}

module.exports = {
  SECCIONES, TIPOS, NATURALEZAS, ESTADOS, CRITERIOS, HORARIOS, DEFECTO, completarAjustes, contiene, plano, todoElTexto, calidad, puntajeDe,
  gustosDe, ajusteGusto, relevancia, masClaros, armarPortada, filtrar, relacionadas, parecido,
};
