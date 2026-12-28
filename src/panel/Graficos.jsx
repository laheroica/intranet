import React, { useMemo } from "react";
import Grafico from "./Grafico";
import { BARES, deudaPorPlazo, evolucionAnual, facturacionDiaria, mesesHasta, PLAZOS, plata, promedioSemanal, resumenBar, totalesPorMes } from "./calculos";
import { COLOR, PLAZO_COLOR, PRINCIPALES } from "./colores";

const mesCorto = (m) => new Date(`${m}-15T12:00`).toLocaleDateString("es-AR", { month: "short" });
const MESES = mesesHasta("2026-12", 12).map(mesCorto);
const CON_ANUAL = [["Felizcitas", "Felizcitas: ventas"], ["Alquileres", "Alquileres: ingresos"]];
const SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function Graficos({ registros, negocios, mes, datos }) {
  const doce = useMemo(() => mesesHasta(mes, 12), [mes]);
  const seis = doce.slice(-6);
  const anual = useMemo(() => [
    ...PRINCIPALES.map(n => ({ nombre: n, color: COLOR[n], valores: totalesPorMes(registros, [n], doce) })),
    { nombre: "Otros", color: COLOR.Otros, valores: totalesPorMes(registros, negocios.filter(n => !PRINCIPALES.includes(n)), doce) },
  ].filter(s => s.valores.some(v => v)), [registros, negocios, doce]);
  // Un mes sin nada cargado corta la línea en vez de hacerla caer a cero.
  const comparados = useMemo(() => anual.map(s => ({ ...s, valores: s.valores.map(v => v || null) })), [anual]);
  const porBar = (fn) => BARES.map(b => ({ nombre: b.nombre, color: COLOR[b.nombre], valores: fn(b) }));
  const diario = useMemo(() => porBar(b => facturacionDiaria(registros, b.nombre, mes)), [registros, mes]);
  const semanal = useMemo(() => porBar(b => promedioSemanal(registros, b.nombre, mesesHasta(mes, 3))), [registros, mes]);
  const anuales = useMemo(() => CON_ANUAL.map(([negocio, titulo]) => {
    const { anio, actual, anterior, total } = evolucionAnual(registros, negocio, mes);
    const series = [{ nombre: String(anio), color: COLOR[negocio], valores: actual }];
    if (anterior.some(v => v)) series.unshift({ nombre: String(anio - 1), color: COLOR.Otros, valores: anterior });
    return { negocio, titulo, nota: `${anio}: ${plata(total)}`, series };
  }), [registros, mes]);
  const plazos = useMemo(() => {
    if (!datos) return null;
    const porLocal = BARES.map(b => deudaPorPlazo(datos, b.id));
    return PLAZOS.map((nombre, i) => ({ nombre, color: PLAZO_COLOR[i], valores: porLocal.map(p => p[i]) }));
  }, [datos]);
  const contra = useMemo(() => datos && BARES.map(b => {
    const meses = seis.map(m => resumenBar(datos, b.id, m));
    return { ...b, series: [
      { nombre: "Ventas", color: COLOR[b.nombre], valores: meses.map(m => m.ventas) },
      { nombre: "Egresos", color: COLOR.Otros, valores: meses.map(m => m.egresos) },
    ] };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [datos, mes]);

  return (
    <div className="p-graficos">
      <div className="p-ancho"><Grafico titulo="Facturación mes a mes" nota="Últimos 12 meses" etiquetas={doce.map(mesCorto)} series={anual} apilado alto={300} /></div>
      <div className="p-ancho"><Grafico titulo="Todos los negocios, mes a mes" nota="Comparados, últimos 12 meses" tipo="linea" puntos etiquetas={doce.map(mesCorto)} series={comparados} alto={300} /></div>
      <Grafico titulo="Los bares, día por día" nota="Mes elegido" tipo="linea" etiquetas={diario[0].valores.map((_, i) => i + 1)} series={diario} />
      <Grafico titulo="Qué día vende más cada bar" nota="Promedio, 3 meses" etiquetas={SEMANA} series={semanal} />
      {anuales.map(a => <Grafico key={a.negocio} titulo={a.titulo} nota={a.nota} etiquetas={MESES} series={a.series} />)}
      {contra && contra.map(b => <Grafico key={b.id} titulo={`${b.nombre}: ventas contra egresos`} nota="Últimos 6 meses, con sueldos" etiquetas={seis.map(mesCorto)} series={b.series} />)}
      {plazos && <div className="p-ancho"><Grafico titulo="Cuándo vence lo que se debe" nota="Hoy, sin descontar notas de crédito" etiquetas={BARES.map(b => b.nombre)} series={plazos} apilado horizontal alto={190} /></div>}
    </div>
  );
}
