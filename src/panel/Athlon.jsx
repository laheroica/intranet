import React, { useCallback, useEffect, useState } from "react";
import { entrarAthlon, leerAthlon, salirAthlon } from "./athlonSesion";
import Conectar from "./Conectar";
import Grafico from "./Grafico";
import { compararAthlon, isoLocal, plata } from "./calculos";
import { COLOR } from "./colores";

const DISCIPLINAS = { CF: "Crossfit", HF: "Heavy Funcional", HX: "Hyrox", TN: "Crossfit Teens", KD: "Crossfit Kids", BP: "Bonus Pack", FB: "FullBody" };
const nombreMes = (m, largo = "short") => new Date(`${m}-15T12:00`).toLocaleDateString("es-AR", { month: largo });
const explicar = (e) => (e.message === "credenciales" ? "Usuario o contraseña incorrectos." : "No se pudo conectar con Athlon. Probá de nuevo en un rato.");
const signo = (n, f) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${f(Math.abs(n))}`;
const cantidad = (n) => Math.round(n).toLocaleString("es-AR");

function Comparacion({ titulo, datos, formato }) {
  const { actual, mesAnterior, promedio3, previos } = datos;
  const linea = (nombre, c) => c && (
    <p><span className={c.dif >= 0 ? "p-sube" : "p-baja"}>{c.dif >= 0 ? "▲" : "▼"} {signo(c.dif, formato)} ({Math.abs(c.pct * 100).toFixed(0)}%)</span> <small>{nombre}: {formato(c.base)}</small></p>
  );
  return (
    <div className="p-compara">
      <h3>{titulo}</h3>
      <strong>{formato(actual)}</strong>
      {linea("contra el mes anterior", mesAnterior)}
      {linea("contra el promedio de los 3 meses anteriores", promedio3)}
      {previos.length > 0 && <dl>{[...previos].reverse().map(p => <React.Fragment key={p.mes}><dt>{nombreMes(p.mes, "long")}</dt><dd>{formato(p.valor)} <small>({signo(p.dif, formato)})</small></dd></React.Fragment>)}</dl>}
    </div>
  );
}

export default function Athlon({ mes }) {
  const [datos, setDatos] = useState(undefined); // undefined = leyendo, null = sin conectar
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    try { setDatos(await leerAthlon()); setError(""); }
    catch { setDatos(d => d || false); setError("No se pudo leer Athlon. Probá actualizar en un rato."); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const alumnos = datos && compararAthlon(datos.meses, mes, "alumnos");
  const plataMes = datos && compararAthlon(datos.meses, mes, "recaudado");
  const hasta = datos ? datos.meses.findIndex(m => m.mes === mes) + 1 : 0;
  const doce = datos ? datos.meses.slice(Math.max(0, hasta - 12), hasta) : [];
  const sedes = doce.length ? doce[doce.length - 1].sedes.map(s => s.codigo) : [];
  const porSede = (campo) => sedes.map(c => ({
    nombre: `Athlon ${c}`, color: COLOR[`Athlon ${c}`] || COLOR.Otros,
    valores: doce.map(m => m.sedes.find(s => s.codigo === c)?.[campo] || 0),
  }));
  const etiquetas = doce.map(m => nombreMes(m.mes));

  return <div className="p-athlon">
    <section className="p-tarjeta">
      <header className="p-cabeza">
        <h2>Athlon</h2>
        <small>Cuenta los alumnos que pagaron la cuota de cada mes</small>
        {datos && <span className="p-derecha">
          <button className="p-boton" onClick={cargar}>Actualizar</button>
          <button className="p-mini" onClick={async () => { await salirAthlon().catch(() => {}); setDatos(null); }}>Desconectar</button>
        </span>}
      </header>
      {datos === undefined && <p className="p-suave">Leyendo Athlon…</p>}
      {datos === null && <Conectar sistema="Athlon" usuario="Usuario" explicar={explicar} conectar={async (u, c) => { await entrarAthlon(u, c); await cargar(); }}
        motivo="Conectate con tu usuario de Athlon para ver alumnos y facturación. Hay que repetirlo una vez por semana." />}
      {error && <p className="p-error" role="alert">{error} {datos === false && <button className="p-boton" onClick={cargar}>Reintentar</button>}</p>}
      {alumnos && <>
        <div className="p-dos">
          <Comparacion titulo="Alumnos" datos={alumnos} formato={cantidad} />
          <Comparacion titulo="Facturación por cuotas" datos={plataMes} formato={plata} />
        </div>
        {mes === isoLocal().slice(0, 7) && <p className="p-suave">El mes está en curso: todavía pueden entrar pagos, y los meses anteriores están completos.</p>}
      </>}
      {datos && !alumnos && <p className="p-suave">No hay datos de Athlon para este mes.</p>}
    </section>
    {doce.length > 0 && <div className="p-graficos">
      <Grafico titulo="Alumnos de Athlon por mes" nota="Últimos 12 meses" etiquetas={etiquetas} series={porSede("alumnos")} apilado dinero={false} />
      <Grafico titulo="Facturación de Athlon por mes" nota="Cuotas, últimos 12 meses" etiquetas={etiquetas} series={porSede("recaudado")} apilado />
      <Grafico titulo="Alumnos por disciplina" nota="Último mes con pagos. Quien hace dos, cuenta en las dos" horizontal dinero={false}
        etiquetas={datos.disciplinas.map(d => DISCIPLINAS[d.disciplina] || d.disciplina)} series={[{ nombre: "Alumnos", color: COLOR["Athlon 107"], valores: datos.disciplinas.map(d => d.cant) }]} />
      <Grafico titulo="Alumnos nuevos por mes" nota="Según la fecha de inicio" dinero={false} etiquetas={etiquetas} series={[{ nombre: "Nuevos", color: COLOR["Athlon 24"], valores: doce.map(m => m.nuevos) }]} />
    </div>}
  </div>;
}
