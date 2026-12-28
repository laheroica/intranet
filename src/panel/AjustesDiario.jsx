import React, { useEffect, useState } from "react";
import { completarAjustes, CRITERIOS, DEFECTO, HORARIOS, masClaros, NATURALEZAS, SECCIONES } from "diario-reglas";
import { guardarAjustes, traerCorridas } from "./almacenDiario";
import { cuando } from "./NotaDiario";
import { FUENTES } from "diario-reglas/fuentes";

const lista = (t) => t.split(/[,\n]/).map(x => x.trim()).filter(Boolean);
const NUEVA = { medio: "", url: "", categoria: "ia", naturaleza: "periodismo" };
const dolares = (n) => `US$ ${(n || 0).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const mesActual = () => new Date(Date.now() - 108e5).toISOString().slice(0, 7);

export default function AjustesDiario({ ajustes, gustos, estado }) {
  const [a, setA] = useState(ajustes);
  const [palabras, setPalabras] = useState({ prioritarias: ajustes.prioritarias.join(", "), excluidas: ajustes.excluidas.join(", ") });
  const [nueva, setNueva] = useState(NUEVA);
  const [aviso, setAviso] = useState("");
  const [corridas, setCorridas] = useState(null);
  useEffect(() => { traerCorridas().then(setCorridas).catch(() => setCorridas([])); }, [estado.ultima, estado.error]);

  const cambiar = (c) => { setA({ ...a, ...c }); setAviso(""); };
  const enCategoria = (id, c) => cambiar({ categorias: { ...a.categorias, [id]: { ...a.categorias[id], ...c } } });
  const grabar = async (datos, texto) => {
    const limpio = completarAjustes(datos);
    try { await guardarAjustes(limpio); setA(limpio); setAviso(texto); } catch (e) { setAviso(`No se pudo guardar (${e.code || "error"}).`); }
  };
  const guardar = () => grabar({ ...a, prioritarias: lista(palabras.prioritarias), excluidas: lista(palabras.excluidas) }, "Ajustes guardados. Las fuentes y los horarios se aplican desde la próxima actualización.");
  const fuentes = [...FUENTES, ...a.fuentesExtra];
  const agregar = (e) => {
    e.preventDefault();
    const medio = nueva.medio.trim(), url = nueva.url.trim();
    if (!medio || !/^https:\/\/[^/]+\.[a-z]{2,}(\/|$)/i.test(url)) { setAviso("Completá el nombre y una dirección que empiece con https://"); return; }
    if (fuentes.some(f => f.medio.toLowerCase() === medio.toLowerCase())) { setAviso("Ya hay una fuente con ese nombre."); return; }
    cambiar({ fuentesExtra: [...a.fuentesExtra, { ...nueva, medio, url }] }); setNueva(NUEVA);
  };
  const tildar = (l, x) => (l.includes(x) ? l.filter(y => y !== x) : [...l, x]);
  const suma = Object.values(a.pesos).reduce((t, n) => t + (Number(n) || 0), 0);
  const gusta = masClaros(gustos.etiquetas, 1, 8), noGusta = masClaros(gustos.etiquetas, -1, 8);
  const gasto = estado.gasto?.mes === mesActual() ? estado.gasto.usd : 0;

  return (
    <section className="d-ajustes" aria-label="Ajustes del diario">
      <div className="p-tarjeta">
        <h3>Secciones</h3>
        {SECCIONES.map(s => <p key={s.id} className="d-renglon">
          <label><input type="checkbox" checked={a.categorias[s.id].activa} onChange={e => enCategoria(s.id, { activa: e.target.checked })} />{s.nombre}</label>
          <label>hasta <input type="number" min="1" max="30" value={a.categorias[s.id].cupo} onChange={e => enCategoria(s.id, { cupo: e.target.value })} /> noticias</label>
        </p>)}
        <h4>Horarios de búsqueda</h4>
        <p className="d-renglon">{HORARIOS.map(h => <label key={h}><input type="checkbox" checked={a.horas.includes(h)} onChange={() => cambiar({ horas: tildar(a.horas, h) })} />{String(h).padStart(2, "0")}:00</label>)}</p>
      </div>

      <div className="p-tarjeta">
        <h3>Temas</h3>
        <label>Darles prioridad<textarea rows="2" placeholder="hyrox, empanadas, whatsapp" value={palabras.prioritarias} onChange={e => setPalabras({ ...palabras, prioritarias: e.target.value })} /></label>
        <label>No mostrar<textarea rows="2" placeholder="criptomonedas, fútbol" value={palabras.excluidas} onChange={e => setPalabras({ ...palabras, excluidas: e.target.value })} /></label>
        <small>Separados por comas.</small>
        <h4>Aprender de lo que hago</h4>
        <p className="d-renglon"><label><input type="checkbox" checked={a.aprender} onChange={e => cambiar({ aprender: e.target.checked })} />Usar lo que guardo, abro y descarto para ordenar las noticias</label></p>
        <p className="p-suave">{gustos.marcas ? <>Aprendió de {gustos.marcas} noticias. {gusta.length > 0 && `Sube: ${gusta.join(", ")}. `}{noGusta.length > 0 && `Baja: ${noGusta.join(", ")}.`}</> : "Todavía no hay suficientes noticias marcadas."} Una de cada cinco se elige sin mirar tus gustos.</p>
        <button className="p-boton" disabled={!gustos.marcas} onClick={() => grabar({ ...a, gustosDesde: Date.now() }, "Listo: el diario empieza a aprender de cero. Tus guardadas siguen igual.")}>Borrar lo aprendido</button>
      </div>

      <div className="p-tarjeta">
        <h3>Qué pesa más al ordenar</h3>
        {Object.entries(CRITERIOS).map(([k, n]) => <p key={k} className="d-renglon"><label htmlFor={`peso-${k}`}>{n}</label><input id={`peso-${k}`} type="number" min="0" max="100" value={a.pesos[k]} onChange={e => cambiar({ pesos: { ...a.pesos, [k]: e.target.value } })} /></p>)}
        <p className="p-suave">Suma {suma}. {suma !== 100 && "No hace falta que dé 100: se reparte en proporción. "}<button className="p-mini" onClick={() => cambiar({ pesos: DEFECTO.pesos })}>Volver a los originales</button></p>
      </div>

      <div className="p-tarjeta">
        <h3>Resúmenes con IA</h3>
        <p className="d-renglon"><label><input type="checkbox" checked={a.usarIA} onChange={e => cambiar({ usarIA: e.target.checked })} />Usar IA paga para traducir, resumir y analizar</label></p>
        <p className="p-suave">Apagada, el diario es gratis. Para usarla también hace falta cargar una clave con saldo en el servidor.</p>
        {a.usarIA && <>
          <label>Modelo<select value={a.modelo} onChange={e => cambiar({ modelo: e.target.value })}><option value="">Opus 5.6 (mejor criterio)</option><option value="claude-sonnet-5-6">Sonnet 5.6 (intermedio)</option><option value="claude-haiku-5-5">Haiku 5.5 (más económico)</option></select></label>
          <p className="d-renglon"><label htmlFor="tope">Tope de gasto por mes, en dólares</label><input id="tope" type="number" min="0" max="500" value={a.topeUsd} onChange={e => cambiar({ topeUsd: e.target.value })} /></p>
          <p className="p-suave">Al llegar al tope sigue en versión gratis hasta el mes siguiente.</p>
        </>}
        <p>Gasto estimado de este mes: <b>{dolares(gasto)}</b></p>
      </div>

      <details className="p-tarjeta d-ancho">
        <summary>Fuentes <small>{fuentes.filter(f => !a.fuentesApagadas.includes(f.medio)).length} activas</small></summary>
        {SECCIONES.map(s => <div key={s.id}><h4>{s.nombre}</h4><p className="d-renglon">{fuentes.filter(f => f.categoria === s.id).map(f => <label key={f.medio}>
          <input type="checkbox" checked={!a.fuentesApagadas.includes(f.medio)} onChange={() => cambiar({ fuentesApagadas: tildar(a.fuentesApagadas, f.medio) })} />{f.medio}
          {a.fuentesExtra.includes(f) && <button className="p-mini" onClick={() => cambiar({ fuentesExtra: a.fuentesExtra.filter(x => x !== f) })}>Quitar</button>}
        </label>)}</p></div>)}
        <h4>Agregar una fuente</h4>
        <form className="d-buscador" onSubmit={agregar}>
          <label>Nombre<input value={nueva.medio} onChange={e => setNueva({ ...nueva, medio: e.target.value })} /></label>
          <label className="d-ancho">Dirección del canal RSS<input type="url" placeholder="https://…/feed" value={nueva.url} onChange={e => setNueva({ ...nueva, url: e.target.value })} /></label>
          <label>Sección<select value={nueva.categoria} onChange={e => setNueva({ ...nueva, categoria: e.target.value })}>{SECCIONES.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
          <label>Qué publica<select value={nueva.naturaleza} onChange={e => setNueva({ ...nueva, naturaleza: e.target.value })}>{Object.entries(NATURALEZAS).filter(([k]) => k !== "comercial").map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <button className="p-boton">Agregar</button>
        </form>
      </details>

      <p className="d-ancho d-guardar"><button className="p-boton p-principal" onClick={guardar}>Guardar ajustes</button>{aviso && <span role="status">{aviso}</span>}</p>

      <details className="p-tarjeta d-ancho">
        <summary>Últimas actualizaciones</summary>
        {!corridas ? <p className="p-suave">Cargando…</p> : !corridas.length ? <p className="p-suave">Todavía no hubo ninguna.</p> : <div className="p-deslizable"><table>
          <thead><tr><th>Cuándo</th><th>Cómo</th><th>Leídas</th><th>Nuevas</th><th>Costo</th><th>Problemas</th></tr></thead>
          <tbody>{corridas.map(c => <tr key={c.inicio}><td>{cuando(c.inicio)}</td><td>{c.origen === "manual" ? "A mano" : "Automática"}{c.modo === "ia" && ", con IA"}</td><td>{c.leidas}</td><td>{c.nuevas}</td><td>{dolares(c.uso?.usd)}</td>
            <td>{[...c.errores, ...c.caidas.map(x => `${x.medio}: ${x.motivo}`)].join(" · ") || "Ninguno"}</td></tr>)}</tbody>
        </table></div>}
      </details>
    </section>
  );
}
