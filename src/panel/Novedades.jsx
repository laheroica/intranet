import React, { useEffect, useMemo, useRef, useState } from "react";
import { ESTADOS, filtrar, relevancia, SECCIONES } from "diario-reglas";
import { traerPagina } from "./almacenDiario";
import { Tarjeta } from "./NotaDiario";

const VER = 24;
const alComienzo = (iso) => (iso ? new Date(`${iso}T00:00:00-03:00`).getTime() : 0);
const alFinal = (iso) => (iso ? new Date(`${iso}T23:59:59-03:00`).getTime() : 0);
const unicos = (l) => [...new Set(l)].sort((a, b) => a.localeCompare(b, "es"));

// Archivo completo. Baja de a páginas y, si hay filtros, sigue bajando hasta juntar resultados.
export default function Novedades({ textoInicial, estadoInicial, ajustes, gustos, version, estadoDe, esNueva, abrir, alMarcar }) {
  const [f, setF] = useState({ texto: textoInicial, soloTitulo: false, categoria: "", medio: "", etiqueta: "", estado: estadoInicial, desde: "", hasta: "" });
  const [orden, setOrden] = useState("fecha");
  const [ver, setVer] = useState(VER);
  const [archivo, setArchivo] = useState({ noticias: [], hayMas: true, ultima: null });
  const [error, setError] = useState("");
  const pedido = useRef(0);
  const cambiar = (k) => (e) => { setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }); setVer(VER); };

  useEffect(() => { pedido.current++; setArchivo({ noticias: [], hayMas: true, ultima: null }); }, [f.desde, f.hasta, version]);

  const encontradas = useMemo(() => {
    const l = filtrar(archivo.noticias, { ...f, desde: 0, hasta: 0 }, estadoDe);
    return orden === "fecha" ? l : l.map(n => ({ n, p: relevancia(n, Date.now(), ajustes, gustos) })).sort((a, b) => b.p - a.p).map(x => x.n);
  }, [archivo, f, orden, estadoDe, ajustes, gustos]);

  // Por relevancia hace falta tener todo; por fecha alcanza con llenar lo que se ve.
  const falta = archivo.hayMas && (orden === "relevancia" || encontradas.length < ver + 1);
  useEffect(() => {
    if (!falta || error) return;
    const mio = ++pedido.current;
    traerPagina({ desde: alComienzo(f.desde), hasta: alFinal(f.hasta), despuesDe: archivo.ultima })
      .then(p => { if (mio === pedido.current) setArchivo(a => ({ noticias: [...a.noticias, ...p.noticias], hayMas: p.hayMas, ultima: p.ultima })); })
      .catch(e => { if (mio === pedido.current) setError(`No se pudo abrir el archivo (${e.code || "error"}).`); });
  }, [falta, archivo, f.desde, f.hasta, error]);

  const medios = useMemo(() => unicos(archivo.noticias.map(n => n.medio)), [archivo]);
  const etiquetas = useMemo(() => unicos(archivo.noticias.flatMap(n => n.etiquetas || [])), [archivo]);
  return (
    <section className="d-seccion" aria-label="Novedades">
      <h3>{estadoInicial ? "Guardadas" : "Novedades"} <small>{encontradas.length}{archivo.hayMas ? " o más" : ""}</small></h3>
      <div className="d-buscador">
        <label className="d-ancho">Buscar<input type="search" placeholder="Palabras del título o del contenido" value={f.texto} onChange={cambiar("texto")} /></label>
        <label>Estado<select value={f.estado} onChange={cambiar("estado")}><option value="">Todas</option>{Object.entries(ESTADOS).map(([id, n]) => <option key={id} value={id}>{n}s</option>)}</select></label>
        <label>Categoría<select value={f.categoria} onChange={cambiar("categoria")}><option value="">Todas</option>{SECCIONES.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
        <label>Fuente<select value={f.medio} onChange={cambiar("medio")}><option value="">Todas</option>{medios.map(m => <option key={m}>{m}</option>)}</select></label>
        <label>Etiqueta<select value={f.etiqueta} onChange={cambiar("etiqueta")}><option value="">Todas</option>{etiquetas.map(m => <option key={m}>{m}</option>)}</select></label>
        <label>Desde<input type="date" value={f.desde} onChange={cambiar("desde")} /></label>
        <label>Hasta<input type="date" value={f.hasta} onChange={cambiar("hasta")} /></label>
        <label>Ordenar por<select value={orden} onChange={e => setOrden(e.target.value)}><option value="fecha">Fecha</option><option value="relevancia">Relevancia</option></select></label>
        <label className="d-tilde"><input type="checkbox" checked={f.soloTitulo} onChange={cambiar("soloTitulo")} />Solo en el título</label>
      </div>
      {error && <p className="p-error" role="alert">{error}</p>}
      <ul className="d-grilla">{encontradas.slice(0, ver).map(n => <Tarjeta key={n.id} nota={n} estado={estadoDe(n.id)} nueva={esNueva(n)} conEstado abrir={abrir} alMarcar={alMarcar} />)}</ul>
      {falta && !error ? <p className="p-suave">Buscando en el archivo…</p> : !encontradas.length && !error && <p className="p-suave">Ninguna noticia coincide con estos filtros.</p>}
      {encontradas.length > ver && <p className="d-mas"><button className="p-boton" onClick={() => setVer(ver + VER)}>Ver más</button></p>}
    </section>
  );
}
