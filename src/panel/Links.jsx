import React, { useState } from "react";
import { esLinkSeguro, leerLinks, nombreLink } from "./calculos";

const SIN_TEMA = "Sin tema";
const deLinks = (items) => items.filter(i => i.tipo === "link" && esLinkSeguro(i.url)).sort((a, b) => b.creado - a.creado);
const sitio = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

export function GuardarLinks({ items, crear, completo }) {
  const [texto, setTexto] = useState("");
  const [tema, setTema] = useState("");
  const [detalle, setDetalle] = useState("");
  const [aviso, setAviso] = useState("");
  const links = deLinks(items);
  const temas = [...new Set(links.map(l => l.tema).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  const guardar = async (e) => {
    e.preventDefault();
    const leidos = leerLinks(texto);
    if (!leidos.length) { setAviso("No encontré ningún link. Tienen que empezar con http:// o https://"); return; }
    const nuevos = leidos.filter(l => !links.some(x => x.url === l.url));
    const previo = [texto, detalle];
    setTexto(""); setDetalle(""); setAviso("");
    const bien = await Promise.all(nuevos.map(l => crear({ tipo: "link", ...l, tema: tema.trim(), detalle: detalle.trim(), visto: false })));
    if (bien.includes(false)) { setTexto(t => t || previo[0]); setDetalle(d => d || previo[1]); return; }
    const repetidos = leidos.length - nuevos.length;
    setAviso([
      nuevos.length ? `${nuevos.length === 1 ? "Link guardado" : `${nuevos.length} links guardados`}. Ya podés cerrar la pestaña.` : "",
      repetidos ? `${repetidos === 1 ? "1 link ya estaba" : `${repetidos} links ya estaban`} en tu lista.` : "",
    ].filter(Boolean).join(" "));
  };
  return (
    <form className="p-guardar" onSubmit={guardar}>
      <textarea rows={2} aria-label="Links" placeholder="Pegá uno o varios links, uno por renglón" value={texto} onChange={e => setTexto(e.target.value)} />
      {completo && <input aria-label="De qué se trata" placeholder="¿De qué se trata? (para acordarte después)" value={detalle} onChange={e => setDetalle(e.target.value)} />}
      <div className="p-nuevo">
        <input list="p-temas" placeholder="Tema (bares, gimnasio…)" value={tema} onChange={e => setTema(e.target.value)} />
        <datalist id="p-temas">{temas.map(t => <option key={t} value={t} />)}</datalist>
        <button className="p-boton p-principal">Guardar</button>
      </div>
      {aviso && <p className="p-suave" role="status">{aviso}</p>}
    </form>
  );
}

export function LinksRecientes({ items, crear, irALinks }) {
  const pendientes = deLinks(items).filter(l => !l.visto);
  return (
    <section className="p-tarjeta p-retomar">
      <header className="p-cabeza"><h2>Links para retomar</h2><small>{pendientes.length}</small>
        <span className="p-derecha"><button className="p-boton" onClick={irALinks}>Ver links</button></span></header>
      <GuardarLinks items={items} crear={crear} />
      <ul>{pendientes.slice(0, 4).map(l => (
        <li key={l.id} className="p-item"><div className="p-cuerpo">
          <a className="p-texto" href={l.url} target="_blank" rel="noopener noreferrer">{nombreLink(l)}</a>
          {l.detalle && <small>{l.detalle}</small>}
        </div></li>
      ))}</ul>
    </section>
  );
}

function Ficha({ link, cambiar, borrar }) {
  const [edicion, setEdicion] = useState(null);
  const campo = (id, nombre, Tipo = "input") => (
    <label>{nombre}<Tipo value={edicion[id]} onChange={e => setEdicion({ ...edicion, [id]: e.target.value })} list={id === "tema" ? "p-temas" : undefined} /></label>
  );
  if (edicion) return (
    <li className="p-ficha">
      {campo("titulo", "Nombre")}{campo("detalle", "De qué se trata", "textarea")}{campo("tema", "Tema")}
      <span className="p-acciones">
        <button className="p-boton p-principal" onClick={async () => {
          const limpio = Object.fromEntries(Object.entries(edicion).map(([k, v]) => [k, v.trim()]));
          if (await cambiar(link.id, limpio)) setEdicion(null);
        }}>Guardar</button>
        <button className="p-boton" onClick={() => setEdicion(null)}>Cancelar</button>
        <button className="p-mini" onClick={() => window.confirm("¿Borrar este link?") && borrar(link.id)}>Borrar</button>
      </span>
    </li>
  );
  const editar = () => setEdicion({ titulo: link.titulo || "", detalle: link.detalle || "", tema: link.tema || "" });
  return (
    <li className={`p-ficha ${link.visto ? "p-visto" : ""}`}>
      <small>{sitio(link.url)} · guardado el {new Date(link.creado).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}</small>
      <a href={link.url} target="_blank" rel="noopener noreferrer" title={link.url}>{nombreLink(link)}</a>
      {link.detalle ? <p>{link.detalle}</p> : <button className="p-mini p-falta" onClick={editar}>Agregar de qué se trata</button>}
      <span className="p-acciones">
        <button className="p-boton" onClick={() => cambiar(link.id, { visto: !link.visto })}>{link.visto ? "Volver a pendientes" : "Marcar como visto"}</button>
        <button className="p-mini" onClick={editar}>Editar</button>
      </span>
    </li>
  );
}

export default function Links({ items, crear, cambiar, borrar }) {
  const [buscar, setBuscar] = useState("");
  const [vista, setVista] = useState("retomar");
  const [tema, setTema] = useState("");
  const links = deLinks(items);
  const temas = [...new Set(links.map(l => l.tema || SIN_TEMA))].sort((a, b) => (a === SIN_TEMA) - (b === SIN_TEMA) || a.localeCompare(b));
  const q = buscar.trim().toLowerCase();
  const enVista = links.filter(l => vista === "todos" || (vista === "vistos") === !!l.visto);
  const visibles = enVista.filter(l => (!tema || (l.tema || SIN_TEMA) === tema)
    && (!q || [l.titulo, l.url, l.tema, l.detalle].join(" ").toLowerCase().includes(q)));
  return <>
    <section className="p-tarjeta">
      <header className="p-cabeza"><h2>Guardar links</h2><small>Pegalos acá y cerrá las pestañas</small></header>
      <GuardarLinks items={items} crear={crear} completo />
    </section>
    <div className="p-filtros">
      {[["retomar", "Para retomar"], ["vistos", "Vistos"], ["todos", "Todos"]].map(([id, n]) => (
        <button key={id} className="p-boton" aria-pressed={vista === id} onClick={() => setVista(id)}>{n}</button>
      ))}
      <select aria-label="Tema" value={tema} onChange={e => setTema(e.target.value)}>
        <option value="">Todos los temas</option>{temas.map(t => <option key={t}>{t}</option>)}
      </select>
      <input type="search" placeholder="Buscar por nombre, sitio o descripción" value={buscar} onChange={e => setBuscar(e.target.value)} />
    </div>
    {temas.map(t => {
      const lista = visibles.filter(l => (l.tema || SIN_TEMA) === t);
      return lista.length > 0 && (
        <section key={t} className="p-grupo">
          <h2>{t} <small>{lista.length}</small></h2>
          <ul className="p-fichas">{lista.map(l => <Ficha key={l.id} link={l} cambiar={cambiar} borrar={borrar} />)}</ul>
        </section>
      );
    })}
    {!visibles.length && <p className="p-suave">{links.length ? "No hay links con estos filtros." : "Todavía no guardaste links. Pegá arriba los de las pestañas que tenés abiertas."}</p>}
  </>;
}
