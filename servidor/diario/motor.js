// Una actualización del diario: leer fuentes, juntar repetidas, elegir, completar y guardar.
// Sin IA (lo normal) no cuesta nada. Si algo falla, lo ya publicado no se toca.
const { FUENTES } = require("../reglas/fuentes");
const lector = require("./leer");
const R = require("../reglas");
const { elegirGratis, fichaGratis } = require("./gratis");

const HORA = 36e5, DIA = 24 * HORA;
const VENTANA = 7 * DIA;
const MAX_CANDIDATAS_IA = 90, MAX_POR_MEDIO = 12, POR_MEDIO_GRATIS = 3, A_LA_VEZ = 6;
const CALIDAD_MINIMA = 53;
const OCUPADO_MS = 6 * 60 * 1000;
const MISMO_HECHO = 0.5;

const mesDe = (ms) => new Date(ms - 3 * HORA).toISOString().slice(0, 7);
const comoFuente = (n) => ({ medio: n.medio, titulo: n.titulo, url: n.url, fecha: n.fecha });
const CONFIANZA = { cientifico: 3, periodismo: 2, empresa: 1 };

function direccionPublica(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && /\.[a-z]{2,}$/i.test(u.hostname) && !/(^|\.)(localhost|local|internal|test)$/i.test(u.hostname);
  } catch { return false; }
}
function fuentesActivas(fuentes, ajustes) {
  const extra = ajustes.fuentesExtra.filter(f => direccionPublica(f.url)).map(f => ({ ...f, naturaleza: R.NATURALEZAS[f.naturaleza] ? f.naturaleza : "periodismo" }));
  return [...fuentes, ...extra].filter(f => ajustes.categorias[f.categoria]?.activa && !ajustes.fuentesApagadas.includes(f.medio));
}

// Notas recientes, sin las ya vistas, agrupadas cuando cuentan el mismo hecho.
function candidatasDe(notas, categoria, { vistas = {}, excluidas = [] }, ahora) {
  const ids = new Set(), porMedio = {}, grupos = [];
  notas.filter(n => n.categoria === categoria && n.fecha <= ahora + HORA && ahora - n.fecha <= VENTANA && !(n.id in vistas))
    .sort((a, b) => b.fecha - a.fecha)
    .forEach(n => {
      if (ids.has(n.id) || (porMedio[n.medio] || 0) >= MAX_POR_MEDIO || excluidas.some(p => R.contiene(`${n.titulo} ${n.extracto}`, p))) return;
      ids.add(n.id); porMedio[n.medio] = (porMedio[n.medio] || 0) + 1;
      const grupo = grupos.find(g => R.parecido(g.nota.titulo, n.titulo) >= MISMO_HECHO);
      if (!grupo) { grupos.push({ nota: n, otras: [] }); return; }
      const mejor = CONFIANZA[n.naturaleza] > CONFIANZA[grupo.nota.naturaleza];
      if (mejor) { grupo.otras.push(grupo.nota); grupo.nota = n; } else if (n.medio !== grupo.nota.medio) grupo.otras.push(n);
    });
  return grupos;
}

const pistasDe = (ajustes, gustos) => [
  ajustes.prioritarias.length && `- Temas que pidió priorizar: ${ajustes.prioritarias.join(", ")}.`,
  gustos.marcas && `- Suele guardar notas sobre: ${R.masClaros(gustos.etiquetas, 1, 8).join(", ") || "todavía sin patrón claro"}. Suele descartar: ${R.masClaros(gustos.etiquetas, -1, 5).join(", ") || "nada en particular"}. Usalo como orientación: dejá lugar a temas nuevos.`,
].filter(Boolean).join("\n");

async function elegirConIA(ia, categoria, grupos, propias, lugares, pistas) {
  const candidatas = grupos.slice(0, MAX_CANDIDATAS_IA);
  const porId = new Map(candidatas.map(g => [g.nota.id, g])), usadas = new Set();
  const elegidas = await ia.elegir(categoria, candidatas.map(g => g.nota), propias, lugares, pistas);
  const buenas = elegidas.filter(e => {
    if (!porId.has(e.id) || usadas.has(e.id) || e.naturaleza === "comercial") return false; // un id inventado no pasa
    usadas.add(e.id);
    return true;
  }).map(e => {
    const g = porId.get(e.id);
    const repetidas = [...new Set(e.repetidas)].filter(id => id !== e.id && porId.has(id)).flatMap(id => [porId.get(id).nota, ...porId.get(id).otras]);
    const { aplicabilidad, impacto, confiabilidad, innovacion } = e;
    return { nota: g.nota, otras: [...g.otras, ...repetidas], puntajes: { aplicabilidad, impacto, confiabilidad, innovacion }, tipo: e.tipo, naturaleza: e.naturaleza, previa: propias.find(p => p.id === e.ya_publicada) };
  });
  return { buenas, evaluadas: candidatas.map(g => g.nota.id) };
}

async function actualizar({ almacen, ia = null, origen = "manual", leer = lector, fuentes = FUENTES, reloj = Date.now, limiteMs = 200000 }) {
  const inicio = reloj();
  const estado = (await almacen.estado()) || {};
  if (estado.enCurso && inicio - estado.enCurso < OCUPADO_MS) return { ocupado: true };
  await almacen.guardarEstado({ enCurso: inicio });

  const mes = mesDe(inicio), gastoPrevio = estado.gasto?.mes === mes ? estado.gasto.usd : 0;
  const corrida = { inicio, origen, modo: "gratis", leidas: 0, nuevas: 0, agrupadas: 0, caidas: [], errores: [], uso: { entrada: 0, salida: 0, usd: 0 } };
  const anotar = (e) => corrida.errores.push(String(e.message || e).slice(0, 200));
  const cerrar = async (datos) => {
    corrida.fin = reloj();
    if (ia) corrida.uso = { ...ia.uso };
    await almacen.registrar(corrida);
    await almacen.guardarEstado({ enCurso: 0, gasto: { mes, usd: gastoPrevio + corrida.uso.usd }, ...datos });
  };

  try {
    const ajustes = R.completarAjustes(await almacen.ajustes());
    const gustos = R.gustosDe(await almacen.marcas(), ajustes);
    const conIA = !!ia && ajustes.usarIA && gastoPrevio < ajustes.topeUsd;
    const quedaSaldo = () => gastoPrevio + ia.uso.usd < ajustes.topeUsd;
    if (conIA) corrida.modo = "ia";
    else if (ia && ajustes.usarIA) anotar("Se llegó al tope de gasto del mes: sigue la versión gratis.");

    const { notas, caidas } = await leer.leerFuentes(fuentesActivas(fuentes, ajustes));
    corrida.leidas = notas.length; corrida.caidas = caidas;
    if (!notas.length) throw new Error("No respondió ninguna fuente");
    // Lo que ya pasó por la IA no se le vuelve a mandar.
    const vistas = Object.fromEntries(Object.entries(estado.vistas || {}).filter(([, t]) => inicio - t < 10 * DIA));
    const publicadas = await almacen.recientes(inicio - 10 * DIA);
    const salteadas = { ...vistas };
    publicadas.forEach(p => { salteadas[p.id] = 1; });

    const cola = [];
    await Promise.all(R.SECCIONES.filter(s => ajustes.categorias[s.id].activa).map(async ({ id: categoria }) => {
      const propias = publicadas.filter(p => p.categoria === categoria);
      const cupo = ajustes.categorias[categoria].cupo;
      const grupos = candidatasDe(notas, categoria, { vistas: salteadas, excluidas: ajustes.excluidas }, inicio);
      grupos.forEach(g => { g.previa = propias.find(p => R.parecido(p.tituloOriginal, g.nota.titulo) >= MISMO_HECHO); });
      const repetidas = grupos.filter(g => g.previa), nuevas = grupos.filter(g => !g.previa);
      repetidas.forEach(g => cola.push({ ...g, orden: 101 }));
      if (!nuevas.length) return;

      if (conIA) {
        try {
          const lugares = Math.max(cupo - propias.filter(p => inicio - p.fecha < DIA).length, Math.ceil(cupo / 2));
          const { buenas, evaluadas } = await elegirConIA(ia, categoria, nuevas, propias, lugares, pistasDe(ajustes, gustos));
          const quedan = buenas.map(b => ({ ...b, orden: R.calidad(b.puntajes, ajustes.pesos) })).filter(b => b.orden >= CALIDAD_MINIMA).sort((a, b) => b.orden - a.orden).slice(0, lugares);
          quedan.forEach(b => cola.push({ ...b, conIA: true }));
          evaluadas.filter(id => !quedan.some(b => b.nota.id === id)).forEach(id => { vistas[id] = inicio; });
          return;
        } catch (e) { anotar(e); } // sin saldo o sin respuesta: esta sección sale gratis
      }
      const porMedio = {};
      elegirGratis(nuevas, ajustes)
        .map(b => ({ ...b, naturaleza: b.nota.naturaleza, orden: R.calidad(b.puntajes, ajustes.pesos) + R.ajusteGusto({ etiquetas: b.etiquetas, medio: b.nota.medio }, gustos), base: R.calidad(b.puntajes, ajustes.pesos) }))
        .filter(b => b.base >= CALIDAD_MINIMA).sort((a, b) => b.orden - a.orden || b.nota.fecha - a.nota.fecha)
        .filter(b => { porMedio[b.nota.medio] = (porMedio[b.nota.medio] || 0) + 1; return porMedio[b.nota.medio] <= Math.max(POR_MEDIO_GRATIS, Math.ceil(cupo / 3)); })
        .slice(0, cupo).forEach(b => cola.push(b));
    }));

    const publicar = async (t) => {
      const { nota, otras, previa } = t;
      if (previa) {
        const sabidas = new Set([previa.url, ...(previa.fuentes || []).map(f => f.url)]);
        const suman = [nota, ...otras].filter(n => !sabidas.has(n.url) && n.medio !== previa.medio).map(comoFuente);
        if (suman.length) { previa.fuentes = [...(previa.fuentes || []), ...suman].slice(0, 8); await almacen.sumarFuentes(previa.id, previa.fuentes, inicio); corrida.agrupadas++; }
        vistas[nota.id] = inicio;
        return;
      }
      const lecturas = await Promise.all([nota, ...(t.conIA ? otras.slice(0, 2) : [])].map(async n => ({ nota: n, ...(await leer.leerNota(n)) })));
      const principal = lecturas[0];
      // Algunos medios reflotan notas viejas en su canal: manda la fecha que dice la página.
      const fecha = principal.publicada < nota.fecha - DIA ? principal.publicada : nota.fecha;
      if (inicio - fecha > VENTANA) { vistas[nota.id] = inicio; return; }
      let ficha;
      if (t.conIA) {
        const { alcanza, ...escrita } = await ia.redactar(nota, lecturas.map((l, i) => ({ nota: l.nota, texto: i ? l.texto.slice(0, 2500) : l.texto })));
        if (!alcanza || !escrita.titulo || !escrita.bajada) { vistas[nota.id] = inicio; return; }
        ficha = { ...escrita, tipo: t.tipo, modo: "ia" };
      } else ficha = fichaGratis(nota, t);
      await almacen.guardar({
        ...ficha, id: nota.id, categoria: nota.categoria, url: nota.url, urlCanonica: principal.canonica || nota.url, medio: nota.medio, autor: nota.autor || "",
        idioma: nota.idioma || "", tituloOriginal: nota.titulo, fecha, creada: reloj(), modificada: reloj(), acontecimiento: nota.id,
        imagen: lecturas.map(l => l.imagen).find(Boolean) || "", naturaleza: t.naturaleza, puntajes: t.puntajes, fuentes: otras.map(comoFuente).slice(0, 8),
      });
      vistas[nota.id] = inicio;
      corrida.nuevas++;
    };
    cola.sort((a, b) => b.orden - a.orden);
    const pedidas = cola.length;
    let fallidas = 0;
    const trabajar = async () => {
      while (cola.length && reloj() - inicio < limiteMs) {
        const t = cola.shift();
        if (t.conIA && !quedaSaldo()) continue; // queda sin marcar: entra en la próxima
        try { await publicar(t); } catch (e) { fallidas++; anotar(e); }
      }
    };
    await Promise.all(Array.from({ length: A_LA_VEZ }, trabajar));
    if (pedidas && fallidas === pedidas) throw new Error("No se pudo guardar ninguna noticia");

    await cerrar({ ultima: reloj(), nuevas: corrida.nuevas, modo: corrida.modo, vistas, error: "" });
    return { nuevas: corrida.nuevas, leidas: corrida.leidas, modo: corrida.modo, caidas: caidas.length, errores: corrida.errores.length };
  } catch (e) {
    anotar(e);
    await cerrar({ error: "No se pudo completar la última actualización." });
    throw e;
  }
}

module.exports = { actualizar, candidatasDe, fuentesActivas, direccionPublica };
