import React, { useState } from "react";
import { cambioDeEstado, estadoDe, ESTADOS, isoLocal, itemsDelDia, moverMes, ordenTareas, prioridadDe, PRIORIDADES, sumarDias } from "./calculos";

const TIPOS = { pendiente: "Tarea", nota: "Nota", idea: "Idea" };
const VISIBLES = 8;
const corta = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
export const pideCompletada = (i) => i.tipo === "pendiente" && estadoDe(i) === "completada";

// Tres botones de color: colorado, naranja y gris oscuro.
function Prioridad({ valor, elegir, de }) {
  return (
    <span className="p-prioridad" role="group" aria-label={`Prioridad de ${de}`}>
      {Object.entries(PRIORIDADES).map(([id, n]) => <button key={id} type="button" data-prioridad={id} aria-pressed={valor === id} aria-label={n} title={n} onClick={() => elegir(id)} />)}
      <small>{PRIORIDADES[valor]}</small>
    </span>
  );
}

export function Item({ item, cambiar, borrar, conFecha }) {
  const [edicion, setEdicion] = useState(null);
  const hoy = isoLocal();
  const estado = estadoDe(item);
  const lista = estado === "completada";
  const tarea = item.tipo === "pendiente";

  if (edicion) return (
    <li className="p-item p-editando">
      <textarea autoFocus rows={3} aria-label="Texto" value={edicion.texto} onChange={e => setEdicion({ ...edicion, texto: e.target.value })} />
      <input type="date" aria-label="Fecha" value={edicion.fecha} onChange={e => setEdicion({ ...edicion, fecha: e.target.value })} />
      <span className="p-acciones">
        <button className="p-boton p-principal" onClick={async () => {
          const texto = edicion.texto.trim();
          if (!texto || await cambiar(item.id, { texto, fecha: edicion.fecha })) setEdicion(null);
        }}>Guardar</button>
        <button className="p-boton" onClick={() => setEdicion(null)}>Cancelar</button>
        <button className="p-mini" onClick={() => window.confirm("¿Borrar esta anotación?") && borrar(item.id)}>Borrar</button>
      </span>
    </li>
  );
  return (
    <li className={`p-item ${lista ? "p-hecho" : ""}`} data-prioridad={tarea && !lista ? prioridadDe(item) : undefined} draggable={tarea} onDragStart={e => e.dataTransfer.setData("text/plain", item.id)}>
      {tarea
        ? <input type="checkbox" checked={lista} aria-label={`Completada: ${item.texto}`} onChange={() => cambiar(item.id, cambioDeEstado(lista ? "por_hacer" : "completada"))} />
        : <span className="p-etiqueta">{TIPOS[item.tipo]}</span>}
      <div className="p-cuerpo">
        <button className="p-texto" title="Tocá para editar" onClick={() => setEdicion({ texto: item.texto, fecha: item.fecha || "" })}>{item.texto}</button>
        <span className="p-pie">
          {lista && item.completada ? <small>Completada el {corta(item.completada)}</small>
            : conFecha && item.fecha && <small className={tarea && !lista && item.fecha < hoy ? "p-baja" : ""}>{item.fecha === hoy ? "Hoy" : corta(item.fecha)}</small>}
          {tarea && <select className="p-estado" data-estado={estado} aria-label={`Estado de: ${item.texto}`} value={estado} onChange={e => cambiar(item.id, cambioDeEstado(e.target.value))}>
            {Object.entries(ESTADOS).map(([id, n]) => <option key={id} value={id}>{id === "completada" ? "Completada" : n}</option>)}
          </select>}
          {tarea && !lista && <Prioridad valor={prioridadDe(item)} de={item.texto} elegir={prioridad => cambiar(item.id, { prioridad })} />}
          {tarea && !lista && item.fecha !== sumarDias(hoy, 1) && <button className="p-mini" onClick={() => cambiar(item.id, { fecha: sumarDias(hoy, 1) })}>A mañana</button>}
        </span>
      </div>
    </li>
  );
}

export function Nuevo({ crear, dia, lugar }) {
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState("pendiente");
  const [prioridad, setPrioridad] = useState("normal");
  const agregar = async (e) => {
    e.preventDefault();
    const escrito = texto.trim();
    if (!escrito) return;
    setTexto(""); setPrioridad("normal");
    const bien = await crear({ tipo, texto: escrito, fecha: dia, ...(tipo === "pendiente" ? { ...cambioDeEstado("por_hacer"), prioridad } : {}) });
    if (!bien) { setTexto(t => t || escrito); setPrioridad(prioridad); }
  };
  return (
    <form className="p-nuevo" onSubmit={agregar}>
      <input placeholder={`Anotá algo para ${lugar}…`} value={texto} onChange={e => setTexto(e.target.value)} />
      <select aria-label="Tipo" value={tipo} onChange={e => setTipo(e.target.value)}>
        {Object.entries(TIPOS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
      </select>
      {tipo === "pendiente" && <Prioridad valor={prioridad} de="la tarea nueva" elegir={setPrioridad} />}
      <button className="p-boton p-principal">Agregar</button>
    </form>
  );
}

export function Hoy({ items, irATareas, ...acciones }) {
  const hoy = isoLocal();
  const { atrasados, delDia } = itemsDelDia(items, hoy, hoy);
  const lista = [...atrasados, ...delDia].sort((x, y) => pideCompletada(x) - pideCompletada(y) || ordenTareas(x, y));
  return (
    <section className="p-tarjeta p-blanco">
      <header className="p-cabeza"><h2>Hoy</h2><small>{new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })}</small>
        <span className="p-derecha"><button className="p-boton" onClick={irATareas}>Ver tareas</button></span></header>
      <Nuevo crear={acciones.crear} dia={hoy} lugar="hoy" />
      <ul>{lista.map(i => <Item key={i.id} item={i} conFecha={i.fecha < hoy} {...acciones} />)}</ul>
      {!lista.length && <p className="p-suave">No hay nada anotado para hoy. Lo que quede sin completar vuelve a aparecer al día siguiente.</p>}
    </section>
  );
}

export default function Tareas({ items, ...acciones }) {
  const hoy = isoLocal(), manana = sumarDias(hoy, 1);
  const [dia, setDia] = useState(hoy);
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [encima, setEncima] = useState("");
  const [todas, setTodas] = useState(false);
  const elegir = (d) => { setDia(d); setMes(d.slice(0, 7)); };

  const [a, m] = mes.split("-").map(Number);
  const huecos = (new Date(a, m - 1, 1).getDay() + 6) % 7; // la semana arranca el lunes
  const conAlgo = new Set(items.filter(i => i.tipo !== "link" && !pideCompletada(i)).map(i => i.fecha));
  const delDia = itemsDelDia(items, dia, hoy).delDia;
  const nombreDia = dia === hoy ? "hoy" : dia === manana ? "mañana" : `el ${corta(dia)}`;
  const tareas = items.filter(i => i.tipo === "pendiente");
  const notas = items.filter(i => i.tipo === "nota" || i.tipo === "idea").sort((x, y) => y.creado - x.creado);

  const soltar = (e, estado) => {
    e.preventDefault(); setEncima("");
    const item = tareas.find(i => i.id === e.dataTransfer.getData("text/plain"));
    if (item && estadoDe(item) !== estado) acciones.cambiar(item.id, cambioDeEstado(estado));
  };

  return <>
    <div className="p-agenda">
      <section className="p-tarjeta">
        <div className="p-mes">
          <button className="p-boton" onClick={() => setMes(moverMes(mes, -1))} aria-label="Calendario: mes anterior">‹</button>
          <strong>{new Date(a, m - 1, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" })}</strong>
          <button className="p-boton" onClick={() => setMes(moverMes(mes, 1))} aria-label="Calendario: mes siguiente">›</button>
        </div>
        <div className="p-calendario">
          {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <span key={i}>{d}</span>)}
          {Array.from({ length: huecos }, (_, i) => <i key={`h${i}`} />)}
          {Array.from({ length: new Date(a, m, 0).getDate() }, (_, i) => {
            const f = `${mes}-${String(i + 1).padStart(2, "0")}`;
            return <button key={f} aria-pressed={f === dia} className={f === hoy ? "p-hoy" : ""} onClick={() => elegir(f)}
              aria-label={`${corta(f)}${conAlgo.has(f) ? ", con anotaciones" : ""}`}>{i + 1}{conAlgo.has(f) && <b />}</button>;
          })}
        </div>
      </section>
      <section className="p-tarjeta p-blanco">
        <header className="p-cabeza"><h2>Para {nombreDia}</h2>
          <span className="p-derecha">
            <button className="p-boton" aria-pressed={dia === hoy} onClick={() => elegir(hoy)}>Hoy</button>
            <button className="p-boton" aria-pressed={dia === manana} onClick={() => elegir(manana)}>Mañana</button>
          </span></header>
        <Nuevo crear={acciones.crear} dia={dia} lugar={nombreDia} />
        <ul>{[...delDia].sort((x, y) => pideCompletada(x) - pideCompletada(y) || ordenTareas(x, y)).map(i => <Item key={i.id} item={i} {...acciones} />)}</ul>
        {!delDia.length && <p className="p-suave">Nada anotado para {nombreDia}.</p>}
      </section>
    </div>

    <div className="p-tablero">
      {Object.entries(ESTADOS).map(([id, nombre]) => {
        const completas = id === "completada";
        const lista = tareas.filter(i => estadoDe(i) === id)
          .sort(completas ? (x, y) => (y.completada || "").localeCompare(x.completada || "") || y.creado - x.creado : ordenTareas);
        const visibles = completas && !todas ? lista.slice(0, VISIBLES) : lista;
        return (
          <section key={id} className={`p-columna p-blanco ${encima === id ? "p-encima" : ""}`} data-estado={id}
            onDragOver={e => { e.preventDefault(); setEncima(id); }} onDragLeave={() => setEncima("")} onDrop={e => soltar(e, id)}>
            <h3>{nombre} <small>{lista.length}</small></h3>
            <ul>{visibles.map(i => <Item key={i.id} item={i} conFecha {...acciones} />)}</ul>
            {!lista.length && <p className="p-suave">{completas ? "Lo que tildes queda guardado acá." : "Arrastrá una tarea hasta acá o cambiale el estado."}</p>}
            {visibles.length < lista.length && <button className="p-boton" onClick={() => setTodas(true)}>Ver las {lista.length} completadas</button>}
          </section>
        );
      })}
    </div>

    <section className="p-tarjeta">
      <header className="p-cabeza"><h2>Notas e ideas</h2><small>{notas.length} guardadas</small></header>
      <ul className="p-notas">{notas.map(i => <Item key={i.id} item={i} conFecha {...acciones} />)}</ul>
      {!notas.length && <p className="p-suave">Elegí "Nota" o "Idea" al anotar algo y queda guardado acá.</p>}
    </section>
  </>;
}
