import React, { useEffect, useMemo, useState } from "react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/instrument-sans";
import "./Panel.css";
import Negocios from "./Negocios";
import Bares from "./Bares";
import Graficos from "./Graficos";
import Athlon from "./Athlon";
import Diario from "./Diario";
import Tareas, { Hoy } from "./Tareas";
import Links, { LinksRecientes } from "./Links";
import { borrar, cambiar, crear, escuchar } from "./almacen";
import { facturacionPanel, isoLocal, moverMes } from "./calculos";

const SISTEMAS = [
  { id: "sistathlon", nombre: "Athlon", url: "https://sistathlon.castresana.com.ar" },
  { id: "sistebar", nombre: "SisteBar", url: "https://sistebar.vercel.app" },
];
// Programa de la PC (Athlon/Media/Factory/PROCESAR.bat): lo abre Windows por la dirección propia
// "athlon-historias:", registrada en HKCU/Software/Classes. En el celular no existe, así que no se muestra.
const EN_WINDOWS = /Windows/.test(navigator.userAgent);
const LogoInstagram = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <defs><linearGradient id="p-insta" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stopColor="#feda75" /><stop offset=".3" stopColor="#fa7e1e" /><stop offset=".55" stopColor="#d62976" /><stop offset=".8" stopColor="#962fbf" /><stop offset="1" stopColor="#4f5bd5" />
    </linearGradient></defs>
    <rect width="24" height="24" rx="6" fill="url(#p-insta)" />
    <g fill="none" stroke="#fff" strokeWidth="1.8"><rect x="4.5" y="4.5" width="15" height="15" rx="4.5" /><circle cx="12" cy="12" r="3.6" /></g>
    <circle cx="16.3" cy="7.7" r="1.1" fill="#fff" />
  </svg>
);
const VISTAS = [["inicio", "Inicio"], ["tareas", "Tareas"], ["links", "Links"]];

// Si el sistema ya está abierto desde el panel, va a esa pestaña sin recargarla.
function abrirSistema(e, { id, url }) {
  const ventana = window.open("", id);
  if (!ventana) return; // el navegador bloqueó la ventana: sigue el link común
  e.preventDefault();
  let nueva = false;
  try { nueva = ventana.location.href === "about:blank"; } catch { /* ya tiene el sistema abierto */ }
  if (nueva) ventana.location.href = url;
  ventana.focus();
}

export default function Panel({ registros: cargados, negocios, sistebar }) {
  const datosBares = sistebar.lectura?.datos;
  const registros = useMemo(() => facturacionPanel(cargados, datosBares), [cargados, datosBares]);
  const [vista, setVista] = useState("inicio");
  const [mes, setMes] = useState(() => isoLocal().slice(0, 7));
  const [items, setItems] = useState(null);
  const [prueba, setPrueba] = useState(false);
  const [error, setError] = useState("");
  const mesActual = isoLocal().slice(0, 7);

  useEffect(() => escuchar(
    (lista, esPrueba) => { setItems(lista); setPrueba(esPrueba); },
    (e) => { setItems([]); setError(`No se pudieron cargar tus tareas y links (${e.code || "error"}).`); }
  ), []);

  // Devuelve si se guardó, para no perder lo escrito cuando falla.
  const acciones = useMemo(() => {
    const probar = (fn) => async (...args) => {
      try { await fn(...args); setError(""); return true; }
      catch (e) { setError(`No se pudo guardar (${e.code || "error"}).`); return false; }
    };
    return { crear: probar(crear), cambiar: probar(cambiar), borrar: probar(borrar) };
  }, []);

  const ir = (v) => { setVista(v); window.scrollTo(0, 0); };
  const propios = { items: items || [], ...acciones };

  return (
    <div className="panel">
      <nav className="p-barra" aria-label="Panel">
        <div>{VISTAS.map(([id, n]) => <button key={id} className="p-solapa" aria-current={vista === id ? "page" : undefined} onClick={() => ir(id)}>{n}</button>)}</div>
        <div>{EN_WINDOWS && <a className="p-boton p-con-logo" href="athlon-historias:abrir" title="Abre el armador de historias de Athlon en esta computadora"><LogoInstagram />Media Factory</a>}{SISTEMAS.map(s => <a key={s.id} className="p-boton" href={s.url} target={s.id} onClick={e => abrirSistema(e, s)}>Abrir {s.nombre} ↗</a>)}</div>
      </nav>

      {error && <p className="p-error" role="alert">{error}</p>}
      {prueba && <p className="p-aviso">Estás en modo prueba: las tareas y los links quedan solo en este navegador hasta publicar el panel.</p>}

      {vista === "tareas" && <Tareas {...propios} />}
      {vista === "links" && <Links {...propios} />}
      {vista === "inicio" && <>
        <div className="p-cima">
        <div className="p-mes p-mes-grande">
          <button className="p-boton" onClick={() => setMes(moverMes(mes, -1))} aria-label="Mes anterior">‹</button>
          <strong>{new Date(`${mes}-15T12:00`).toLocaleDateString("es-AR", { month: "long", year: "numeric" })}</strong>
          <button className="p-boton" disabled={mes >= mesActual} onClick={() => setMes(moverMes(mes, 1))} aria-label="Mes siguiente">›</button>
        </div>
        {cargados.length ? <Negocios registros={registros} negocios={negocios} mes={mes} faltaSisteBar={sistebar.sesion === null} /> : <p className="p-aviso" role="status">Cargando la facturación…</p>}
        </div>
        <div className="p-lienzo">
        <div>
        <Hoy {...propios} irATareas={() => ir("tareas")} />
        <Bares mes={mes} sistebar={sistebar} />
        </div>
        <div>
        <Graficos registros={registros} negocios={negocios} mes={mes} datos={datosBares} />
        <Athlon mes={mes} />
        </div>
        <div className="p-zona-links"><LinksRecientes items={propios.items} crear={acciones.crear} irALinks={() => ir("links")} /></div>
        <div className="p-zona-diario"><Diario /></div>
        </div>
      </>}
    </div>
  );
}
