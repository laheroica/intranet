import React, { useEffect, useRef, useState } from "react";
import { Bar, Line } from "react-chartjs-2";
import { FONDO, GRILLA, SUAVE, TINTA } from "./colores";
import { plata } from "./calculos";

const corto = (v) => (Math.abs(v) >= 1e6 ? `$${(v / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M` : plata(v));
const FUENTE = "'Instrument Sans Variable', sans-serif";

// alAbrir: qué hacer al tocar el gráfico (los nombres de arriba prenden y apagan cada serie).
function Dibujo({ tipo, etiquetas, series, apilado, horizontal, puntos, valor, dinero, grande, alAbrir }) {
  const LETRA = { family: FUENTE, size: grande ? 15 : 12 };
  const Forma = tipo === "linea" ? Line : Bar;
  const ejeValor = {
    stacked: apilado, beginAtZero: true, border: { display: false }, grid: { color: GRILLA },
    ticks: { color: SUAVE, font: LETRA, maxTicksLimit: 5, precision: 0, callback: dinero ? corto : undefined },
  };
  const ejeNombre = { stacked: apilado, border: { display: false }, grid: { display: false }, ticks: { color: SUAVE, font: LETRA, maxRotation: 0, autoSkipPadding: 8 } };
  return (
          <Forma
            data={{
              labels: etiquetas,
              datasets: series.map(s => ({
                label: s.nombre, data: s.valores, backgroundColor: s.color, borderColor: tipo === "linea" ? s.color : FONDO,
                ...(tipo === "linea"
                  ? { borderWidth: 2, pointRadius: puntos ? (grande ? 6 : 4) : 0, pointHoverRadius: puntos ? 8 : 5, tension: 0.25 }
                  : { borderWidth: apilado ? 1 : 0, borderRadius: apilado ? 0 : 4, maxBarThickness: grande ? 70 : 34, categoryPercentage: 0.75, barPercentage: 0.92 }),
              })),
            }}
            options={{
              indexAxis: horizontal ? "y" : "x", maintainAspectRatio: false, animation: false, onClick: alAbrir,
              interaction: { mode: "index", axis: horizontal ? "y" : "x", intersect: false },
              scales: horizontal ? { x: ejeValor, y: ejeNombre } : { x: ejeNombre, y: ejeValor },
              plugins: {
                legend: { display: series.length > 1, position: "top", align: "start", labels: { color: TINTA, font: LETRA, usePointStyle: true, pointStyle: tipo === "linea" ? "line" : "rectRounded", boxHeight: 7 } },
                tooltip: { titleFont: LETRA, bodyFont: LETRA, callbacks: {
                  label: (p) => `${p.dataset.label}: ${valor(horizontal ? p.parsed.x : p.parsed.y)}`,
                  footer: (ps) => (apilado ? `Total: ${valor(ps.reduce((s, p) => s + ((horizontal ? p.parsed.x : p.parsed.y) || 0), 0))}` : ""),
                } },
              },
            }}
          />
  );
}

function Tabla({ etiquetas, series, valor }) {
  return (
        <details>
          <summary>Ver en tabla</summary>
          <div className="p-tabla"><table>
            <thead><tr><th> </th>{series.map(s => <th key={s.nombre}>{s.nombre}</th>)}</tr></thead>
            <tbody>{etiquetas.map((e, i) => <tr key={e}><td>{e}</td>{series.map(s => <td key={s.nombre}>{s.valores[i] == null ? "—" : valor(s.valores[i])}</td>)}</tr>)}</tbody>
          </table></div>
        </details>
  );
}

// El mismo gráfico, grande y en el medio de la pantalla.
function Grande({ titulo, nota, cerrar, ...datos }) {
  const ventana = useRef(null);
  useEffect(() => { const v = ventana.current; if (v && !v.open) v.showModal?.(); }, []);
  return (
    <dialog ref={ventana} className="g-grande" aria-label={titulo} onClose={cerrar} onClick={e => e.target === ventana.current && ventana.current.close()}>
      <div>
        <header><h2>{titulo}</h2>{nota && <small>{nota}</small>}<button className="p-boton" onClick={() => ventana.current.close()}>Cerrar</button></header>
        <div className="g-lienzo"><Dibujo {...datos} grande /></div>
        <Tabla {...datos} />
      </div>
    </dialog>
  );
}

// Título, gráfico y la misma información en tabla. Al tocarlo se abre grande.
// series: [{ nombre, valores, color }]; un color por serie, o uno por barra si es una lista.
export default function Grafico({ titulo, nota, tipo = "barras", alto = 260, dinero = true, ...resto }) {
  const [abierto, setAbierto] = useState(false);
  const abrir = () => setAbierto(true);
  const datos = { ...resto, tipo, dinero, valor: dinero ? plata : (v) => v.toLocaleString("es-AR") };
  const conDatos = resto.series.some(s => s.valores.some(v => v));
  return (
    <section className="p-tarjeta">
      <header className="p-cabeza"><h2>{titulo}</h2>{nota && <small title={nota}>{nota}</small>}</header>
      {!conDatos ? <p className="p-suave">Todavía no hay datos para este gráfico.</p> : <>
        <div className="g-chico" style={{ height: `var(--alto-grafico, ${alto}px)` }}><Dibujo {...datos} alAbrir={abrir} /></div>
        <div className="g-pie"><Tabla {...datos} /><button className="p-mini" onClick={abrir} aria-label={`Ver grande: ${titulo}`}>⤢ Ver grande</button></div>
        {abierto && <Grande titulo={titulo} nota={nota} cerrar={() => setAbierto(false)} {...datos} />}
      </>}
    </section>
  );
}
