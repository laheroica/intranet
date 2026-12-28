import React, { useMemo } from "react";
import { conectar, desconectar } from "./sistebar";
import Conectar from "./Conectar";
import { BARES, plata, resumenBar } from "./calculos";
import { COLOR } from "./colores";

const explicar = (e) => (e.code === "auth/network-request-failed" ? "No hay conexión. Probá de nuevo."
  : e.code === "auth/too-many-requests" ? "Demasiados intentos. Esperá unos minutos."
  : ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"].includes(e.code) ? "Email o contraseña incorrectos."
  : `No se pudo conectar (${e.code || "error"}).`);

export default function Bares({ mes, sistebar }) {
  const { sesion, lectura, cargando, error, actualizar } = sistebar;
  const bares = useMemo(() => lectura && BARES.map(b => ({ ...b, ...resumenBar(lectura.datos, b.id, mes) })), [lectura, mes]);
  const total = (campo) => bares.reduce((s, b) => s + b[campo], 0);
  const fila = (nombre, campo, clase = "") => (
    <tr className={clase}><th scope="row">{nombre}</th>{bares.map(b => <td key={b.id}>{plata(b[campo])}</td>)}<td>{plata(total(campo))}</td></tr>
  );
  return (
    <section className="p-tarjeta">
      <header className="p-cabeza">
        <h2>Plata de los bares</h2>
        {lectura && <small>SisteBar, leído a las {new Date(lectura.hora).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}</small>}
        {sesion && <span className="p-derecha">
          <button className="p-boton" disabled={cargando} onClick={() => actualizar(true)}>{cargando ? "Leyendo…" : "Actualizar"}</button>
          <button className="p-mini" onClick={() => desconectar()}>Desconectar</button>
        </span>}
      </header>
      {sesion === null && <Conectar sistema="SisteBar" usuario="Email" conectar={conectar} explicar={explicar}
        motivo="Las ventas y las deudas de los bares salen de SisteBar. Conectate una vez y queda recordado en este navegador." />}
      {error && <p className="p-error" role="alert">{error}</p>}
      {(sesion === undefined || (cargando && !bares)) && <p className="p-suave">Leyendo SisteBar…</p>}
      {bares && <>
        <div className="p-tabla"><table className="p-cuentas">
          <thead><tr><th> </th>{bares.map(b => <th key={b.id} scope="col"><i style={{ background: COLOR[b.nombre] }} />{b.nombre}</th>)}<th scope="col">Los dos</th></tr></thead>
          <tbody>
            {fila("Debe hoy", "debe", "p-fuerte")}
            {fila("Ya vencido", "vencido", "p-sub p-rojo")}
            {fila("Vence en 7 días", "semana", "p-sub")}
            {fila("Le deben hoy", "porCobrar")}
            {fila("Ventas del mes", "ventas", "p-fuerte")}
            {fila("Plata que entró", "cobrado", "p-sub")}
            {fila("Egresos del mes", "egresos", "p-fuerte")}
            {fila("Compras, gastos e inversión", "compras", "p-sub")}
            {fila("Sueldos, cargas y gremio", "sueldos", "p-sub")}
            {fila("Resultado del mes", "resultado", "p-fuerte")}
          </tbody>
        </table></div>
        <div className="p-dos">
          {bares.filter(b => b.proveedores.length).map(b => (
            <details key={b.id}>
              <summary>A quién le debe {b.nombre} ({b.proveedores.length})</summary>
              <dl>{b.proveedores.map(p => <React.Fragment key={p.nombre}><dt>{p.nombre}</dt><dd>{plata(p.saldo)}</dd></React.Fragment>)}</dl>
            </details>
          ))}
        </div>
        <p className="p-suave">Son las mismas cuentas que el Consolidado mensual de SisteBar. Las ventas suman viandas, eventos y cuentas corrientes, cobradas o no.</p>
      </>}
    </section>
  );
}
