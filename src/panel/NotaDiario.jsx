import React, { useEffect, useRef, useState } from "react";
import { ESTADOS, NATURALEZAS, SECCIONES, TIPOS } from "diario-reglas";
import { esLinkSeguro } from "./calculos";
import { useNota } from "./traductor";

export const cuando = (ms) => new Date(ms).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
export const nombreSeccion = (id) => SECCIONES.find(s => s.id === id)?.nombre;

const Externo = ({ url, children, className, onClick }) => (esLinkSeguro(url) ? <a className={className} href={url} target="_blank" rel="noopener noreferrer" onClick={onClick}>{children}</a> : <span>{children}</span>);

function Imagen({ nota }) {
  const [rota, setRota] = useState(false);
  return nota.imagen && !rota ? <img src={nota.imagen} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setRota(true)} /> : null;
}

function Acciones({ nota, estado, alMarcar }) {
  return <>
    <button className="p-boton" aria-pressed={estado === "guardada"} onClick={() => alMarcar(nota, estado === "guardada" ? "leida" : "guardada")}>{estado === "guardada" ? "Guardada" : "Guardar"}</button>
    <button className="p-mini" onClick={() => alMarcar(nota, estado === "descartada" ? "pendiente" : "descartada")}>{estado === "descartada" ? "Restaurar" : "Descartar"}</button>
  </>;
}

const Etiquetas = ({ nota, children }) => <p className="d-etiquetas">
  {nota.tipo && <span className="d-tipo" data-tipo={nota.tipo}>{TIPOS[nota.tipo]}</span>}
  {nota.naturaleza !== "periodismo" && <span>{NATURALEZAS[nota.naturaleza]}</span>}
  {children}
  {(nota.etiquetas || []).map(e => <span key={e}>{e}</span>)}
</p>;

export function Tarjeta({ nota: original, estado, nueva, principal, conEstado, abrir, alMarcar }) {
  const nota = useNota(original);
  return (
    <li className={`d-nota ${principal ? "d-principal" : ""}`} data-estado={estado}>
      <Imagen nota={nota} />
      <div className="d-cuerpo">
        <p className="d-origen">{nueva && estado === "pendiente" && <b>Nueva</b>}<span>{nota.medio}</span><time dateTime={new Date(nota.fecha).toISOString()}>{cuando(nota.fecha)}</time><span>{nombreSeccion(nota.categoria)}</span>{conEstado && <span>{ESTADOS[estado]}</span>}</p>
        <h4 lang={nota.enIngles ? "en" : undefined}><button onClick={() => abrir(original)}>{nota.titulo}</button></h4>
        <p className="d-bajada" lang={nota.enIngles ? "en" : undefined}>{nota.bajada}</p>
        <Etiquetas nota={nota}>{nota.enIngles && <span>en inglés</span>}{nota.traducida && <span>traducción automática</span>}</Etiquetas>
        <p className="p-acciones"><button className="p-boton" onClick={() => abrir(original)}>Leer más</button><Acciones nota={original} estado={estado} alMarcar={alMarcar} /></p>
      </div>
    </li>
  );
}

export function Ficha({ nota: original, estado, puntaje, parecidas, abrir, cerrar, alMarcar }) {
  const nota = useNota(original);
  const ventana = useRef(null);
  useEffect(() => { const v = ventana.current; if (v && !v.open) v.showModal?.(); }, []);
  useEffect(() => { ventana.current?.scrollTo?.(0, 0); }, [nota.id]);
  const { resumen = [], puntos = [], aplicaciones = [], fuentes = [], oportunidad: o } = nota;
  const analisis = nota.importancia || nota.impacto || aplicaciones.length > 0;
  return (
    <dialog ref={ventana} className="d-ficha" aria-labelledby="d-titulo" onClose={cerrar} onClick={e => e.target === ventana.current && ventana.current.close()}>
      <article>
        <header>
          <p className="d-origen"><span>{nota.medio}</span><time>{cuando(nota.fecha)}</time><span>{nombreSeccion(nota.categoria)}</span>{nota.autor && <span>{nota.autor}</span>}</p>
          <button className="p-boton" onClick={() => ventana.current.close()}>Cerrar</button>
        </header>
        <h2 id="d-titulo">{nota.titulo}</h2>
        <Etiquetas nota={nota}><span>Relevancia {puntaje} de 100</span>{nota.traducida && <span>traducción automática</span>}</Etiquetas>
        <Imagen nota={nota} />

        <section>
          <h3>Lo que publica la fuente</h3>
          {(resumen.length ? resumen : [nota.bajada]).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
          {puntos.length > 0 && <ul className="d-puntos">{puntos.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          <p className="d-original"><small>{nota.titulo !== nota.tituloOriginal && `Título original: ${nota.tituloOriginal}`}</small><Externo className="p-boton p-principal" url={nota.url}>Leer en {nota.medio} ↗</Externo></p>
          {fuentes.length > 0 && <><h4>También lo publicaron</h4><ul className="d-fuentes">{fuentes.map(f => <li key={f.url}><Externo url={f.url}>{f.titulo}</Externo> <small>{f.medio}, {cuando(f.fecha)}</small></li>)}</ul></>}
        </section>

        {analisis && <section className="d-analisis">
          <h3>Análisis de la IA</h3>
          <small>Interpretación propia para tus negocios. No está en la nota original.</small>
          {nota.importancia && <><h4>Por qué importa</h4><p>{nota.importancia}</p></>}
          {aplicaciones.length > 0 && <><h4>Cómo se podría aplicar</h4><ul className="d-puntos">{aplicaciones.map((p, i) => <li key={i}>{p}</li>)}</ul></>}
          {nota.impacto && <><h4>Impacto posible en negocios</h4><p>{nota.impacto}</p></>}
        </section>}

        {o && <section className="d-oportunidad">
          <h3>Oportunidad de negocio</h3>
          <p>{o.idea}</p>
          <dl><dt>Para quién</dt><dd>{o.para_quien}</dd><dt>Primer paso</dt><dd>{o.primer_paso}</dd><dt>Riesgos</dt><dd>{o.riesgos}</dd></dl>
        </section>}

        {parecidas.length > 0 && <section><h3>Noticias relacionadas</h3><ul className="d-fuentes">{parecidas.map(n => <li key={n.id}><button onClick={() => abrir(n)}>{n.titulo}</button> <small>{n.medio}, {cuando(n.fecha)}</small></li>)}</ul></section>}
        <p className="p-acciones"><Acciones nota={original} estado={estado} alMarcar={alMarcar} /></p>
      </article>
    </dialog>
  );
}
