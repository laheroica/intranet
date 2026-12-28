import React, { useEffect, useMemo, useState } from "react";
import { armarPortada, completarAjustes, gustosDe, relacionadas, relevancia } from "diario-reglas";
import { escucharDiario, marcar, pedirActualizacion, ultimaVisita } from "./almacenDiario";
import { cuando, Ficha, Tarjeta } from "./NotaDiario";
import Novedades from "./Novedades";
import AjustesDiario from "./AjustesDiario";
import { activarTraductor, useTraductor } from "./traductor";

const MOTIVOS = {
  configuracion: "Falta terminar la puesta en marcha del diario en el servidor.",
  permiso: "Tu sesión no tiene permiso para actualizar el diario. Volvé a entrar.",
};
const VISTAS = [["portada", "Portada"], ["guardadas", "Guardadas"], ["novedades", "Novedades"], ["ajustes", "Ajustes"]];

export default function Diario() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [vista, setVista] = useState("portada");
  const [seccion, setSeccion] = useState("");
  const [buscar, setBuscar] = useState("");
  const [abierta, setAbierta] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [visita] = useState(ultimaVisita);
  const traductor = useTraductor();

  useEffect(() => escucharDiario(
    (d) => { setDatos(d); setError(""); },
    (e) => setError(`No se pudo abrir el diario (${e.code || "error"}).`)
  ), []);

  const ajustes = useMemo(() => completarAjustes(datos?.ajustes), [datos]);
  const marcas = useMemo(() => datos?.marcas || {}, [datos]);
  const gustos = useMemo(() => gustosDe(Object.values(marcas), ajustes), [marcas, ajustes]);
  const estadoDe = useMemo(() => (id) => marcas[id]?.estado || "pendiente", [marcas]);
  const portada = useMemo(() => armarPortada(datos?.noticias || [], estadoDe, ajustes, gustos, Date.now()), [datos, estadoDe, ajustes, gustos]);
  const esNueva = (n) => n.creada > visita;
  const enPortada = portada.flatMap(s => s.noticias);
  const nuevas = enPortada.filter(n => esNueva(n) && estadoDe(n.id) === "pendiente").length;
  const visibles = portada.filter(s => (!seccion || s.id === seccion) && s.noticias.length);

  const actualizar = async () => {
    setBuscando(true); setAviso("");
    try {
      const r = await pedirActualizacion();
      setAviso(r.ocupado ? "Ya hay una actualización en marcha." : r.reciente ? "Se actualizó hace menos de 10 minutos."
        : r.nuevas ? `${r.nuevas === 1 ? "Se sumó 1 noticia" : `Se sumaron ${r.nuevas} noticias`}.` : "No hay noticias nuevas que valgan la pena.");
    } catch (e) { setAviso(MOTIVOS[e.motivo] || "No se pudo actualizar. Las noticias anteriores siguen acá; probá de nuevo en unos minutos."); }
    finally { setBuscando(false); }
  };
  const alMarcar = async (nota, estado) => {
    try { await marcar(nota, estado); setAviso(""); if (estado === "descartada") setAbierta(null); }
    catch (e) { setAviso(`No se pudo guardar (${e.code || "error"}).`); }
  };
  const abrir = (nota) => { setAbierta(nota); if (estadoDe(nota.id) === "pendiente") alMarcar(nota, "leida"); };
  const ir = (v) => { setVista(v); setAviso(""); setBuscar(""); };
  const comun = { estadoDe, esNueva, abrir, alMarcar };

  return (
    <section className="diario" aria-label="Diario digital inteligente">
      <header className="d-cabezal">
        <div>
          <p className="d-fecha">{new Date().toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h2>Diario digital inteligente</h2>
        </div>
        <div className="d-estado">
          <span>{datos?.estado.ultima ? `Actualizado el ${cuando(datos.estado.ultima)}` : "Sin actualizaciones todavía"}{nuevas > 0 && <b> · {nuevas} {nuevas === 1 ? "nueva" : "nuevas"}</b>}</span>
          <button className="p-boton" disabled={buscando} onClick={actualizar}>{buscando ? "Buscando noticias…" : "Actualizar"}</button>
        </div>
      </header>
      <nav className="p-filtros" aria-label="Diario">
        {VISTAS.map(([id, n]) => <button key={id} className="p-boton" aria-pressed={vista === id} onClick={() => ir(id)}>{n}</button>)}
        {vista === "portada" && <form onSubmit={e => { e.preventDefault(); if (buscar.trim()) setVista("novedades"); }}>
          <input type="search" aria-label="Buscar noticias" placeholder="Buscar en todo el diario" value={buscar} onChange={e => setBuscar(e.target.value)} />
        </form>}
      </nav>

      {error && <p className="p-error" role="alert">{error}</p>}
      {aviso && <p className="p-aviso" role="status">{aviso}</p>}
      {datos?.estado.error && <p className="p-aviso">{datos.estado.error} Se muestran las noticias anteriores.</p>}
      {(traductor === "falta" || traductor === "bajando") && vista !== "ajustes" && <p className="p-aviso d-traducir">Algunas noticias están en inglés. Tu navegador puede traducirlas gratis.
        <button className="p-boton" disabled={traductor === "bajando"} onClick={activarTraductor}>{traductor === "bajando" ? "Preparando…" : "Traducir al español"}</button></p>}

      {vista === "portada" && <>
        <div className="p-filtros d-secciones">
          <button className="p-mini" aria-pressed={!seccion} onClick={() => setSeccion("")}>Todas</button>
          {portada.map(s => <button key={s.id} className="p-mini" aria-pressed={seccion === s.id} onClick={() => setSeccion(s.id)}>{s.nombre}</button>)}
        </div>
        {visibles.map(s => (
          <section key={s.id} className="d-seccion">
            <h3>{s.nombre} <small>{s.noticias.length}</small></h3>
            <ul className="d-grilla">{s.noticias.map((n, i) => <Tarjeta key={n.id} nota={n} estado={estadoDe(n.id)} nueva={esNueva(n)} principal={i === 0} abrir={abrir} alMarcar={alMarcar} />)}</ul>
          </section>
        ))}
        {datos && !visibles.length && <p className="p-suave">{datos.noticias.length ? "No hay noticias recientes para mostrar. Las anteriores están en Novedades." : "Todavía no hay noticias. Tocá Actualizar para la primera búsqueda."}</p>}
      </>}
      {datos && (vista === "novedades" || vista === "guardadas") && <Novedades key={vista} textoInicial={buscar} estadoInicial={vista === "guardadas" ? "guardada" : ""}
        ajustes={ajustes} gustos={gustos} version={`${datos.estado.ultima}-${datos.noticias.length}`} {...comun} />}
      {datos && vista === "ajustes" && <AjustesDiario ajustes={ajustes} gustos={gustos} estado={datos.estado} />}

      {abierta && <Ficha nota={abierta} estado={estadoDe(abierta.id)} puntaje={relevancia(abierta, Date.now(), ajustes, gustos)} parecidas={relacionadas(datos.noticias, abierta, estadoDe)}
        abrir={abrir} cerrar={() => setAbierta(null)} alMarcar={alMarcar} />}
    </section>
  );
}
