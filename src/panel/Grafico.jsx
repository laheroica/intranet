import React from "react";
import { Bar, Line } from "react-chartjs-2";
import { FONDO, GRILLA, SUAVE, TINTA } from "./colores";
import { plata } from "./calculos";

const corto = (v) => (Math.abs(v) >= 1e6 ? `$${(v / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M` : plata(v));
const LETRA = { family: "'Instrument Sans Variable', sans-serif", size: 12 };

// Título, gráfico y la misma información en tabla.
// series: [{ nombre, valores, color }]; un color por serie, o uno por barra si es una lista.
export default function Grafico({ titulo, nota, tipo = "barras", etiquetas, series, apilado, horizontal, puntos, dinero = true, alto = 260 }) {
  const Forma = tipo === "linea" ? Line : Bar;
  const valor = dinero ? plata : (v) => v.toLocaleString("es-AR");
  const conDatos = series.some(s => s.valores.some(v => v));
  const ejeValor = {
    stacked: apilado, beginAtZero: true, border: { display: false }, grid: { color: GRILLA },
    ticks: { color: SUAVE, font: LETRA, maxTicksLimit: 5, precision: 0, callback: dinero ? corto : undefined },
  };
  const ejeNombre = { stacked: apilado, border: { display: false }, grid: { display: false }, ticks: { color: SUAVE, font: LETRA, maxRotation: 0, autoSkipPadding: 8 } };
  return (
    <section className="p-tarjeta">
      <header className="p-cabeza"><h2>{titulo}</h2>{nota && <small title={nota}>{nota}</small>}</header>
      {!conDatos ? <p className="p-suave">Todavía no hay datos para este gráfico.</p> : <>
        <div style={{ height: `var(--alto-grafico, ${alto}px)`, position: "relative" }}>
          <Forma
            data={{
              labels: etiquetas,
              datasets: series.map(s => ({
                label: s.nombre, data: s.valores, backgroundColor: s.color, borderColor: tipo === "linea" ? s.color : FONDO,
                ...(tipo === "linea"
                  ? { borderWidth: 2, pointRadius: puntos ? 4 : 0, pointHoverRadius: puntos ? 6 : 5, tension: 0.25 }
                  : { borderWidth: apilado ? 1 : 0, borderRadius: apilado ? 0 : 4, maxBarThickness: 34, categoryPercentage: 0.75, barPercentage: 0.92 }),
              })),
            }}
            options={{
              indexAxis: horizontal ? "y" : "x", maintainAspectRatio: false, animation: false,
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
        </div>
        <details>
          <summary>Ver en tabla</summary>
          <div className="p-tabla"><table>
            <thead><tr><th> </th>{series.map(s => <th key={s.nombre}>{s.nombre}</th>)}</tr></thead>
            <tbody>{etiquetas.map((e, i) => <tr key={e}><td>{e}</td>{series.map(s => <td key={s.nombre}>{s.valores[i] == null ? "—" : valor(s.valores[i])}</td>)}</tr>)}</tbody>
          </table></div>
        </details>
      </>}
    </section>
  );
}
