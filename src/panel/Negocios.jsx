import React, { useMemo } from "react";
import { esBar, facturacionPorNegocio, isoLocal, plata } from "./calculos";
import { COLOR, PRINCIPALES } from "./colores";

const DIAS_AL_DIA = 2;
const MENSUALES = ["Alquileres"]; // se cobran una vez por mes: no se atrasan por días
const atraso = (iso) => Math.round((new Date(`${isoLocal()}T12:00`) - new Date(`${iso}T12:00`)) / 864e5);

// Un cartel por negocio: prendido si está cargado al día, apagado si se atrasó.
export default function Negocios({ registros, negocios, mes, faltaSisteBar }) {
  const filas = useMemo(() => facturacionPorNegocio(registros, negocios, mes), [registros, negocios, mes]);
  const enCurso = mes === isoLocal().slice(0, 7);
  const otros = filas.filter(f => !PRINCIPALES.includes(f.negocio) && f.total);
  return (
    <section className="p-calle" aria-label="Facturación por negocio">
      <div className="p-total">
        <span>Facturación de todos los negocios</span>
        <strong>{plata(filas.reduce((s, f) => s + f.total, 0))}</strong>
        {otros.length > 0 && <small>Incluye {otros.map(f => `${f.negocio} ${plata(f.total)}`).join(", ")}</small>}
      </div>
      <div className="p-carteles">
        {PRINCIPALES.map(n => {
          const f = filas.find(x => x.negocio === n);
          if (!f) return null;
          const dias = f.ultima ? atraso(f.ultima) : null;
          const prendido = enCurso && !MENSUALES.includes(n) ? dias != null && dias <= DIAS_AL_DIA : !!f.total;
          return (
            <div key={n} className={`p-cartel ${prendido ? "p-prendido" : ""}`} style={{ "--luz": COLOR[n] }}>
              <h3>{n}</h3>
              <strong>{plata(f.total)}</strong>
              {f.variacion != null
                ? <span className={f.variacion >= 0 ? "p-sube" : "p-baja"}>{f.variacion >= 0 ? "▲" : "▼"} {Math.abs(f.variacion * 100).toFixed(0)}% <small>vs. mes anterior{enCurso && ", misma fecha"}</small></span>
                : <span><small>Sin mes anterior para comparar</small></span>}
              {faltaSisteBar && esBar(n) && <small className="p-solo-cajas">Solo cajas. Conectá SisteBar más abajo para ver las ventas completas.</small>}
              <small>{!f.ultima ? "Sin cargas este mes" : !enCurso ? "Mes cerrado" : MENSUALES.includes(n) ? `Última carga: ${f.ultima.slice(8)}/${f.ultima.slice(5, 7)}` : prendido ? `Al día, hasta el ${f.ultima.slice(8)}/${f.ultima.slice(5, 7)}` : `Sin cargar hace ${dias} días`}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}
