// Cuentas del panel, sin pantalla ni base de datos, para poder probarlas solas.
import { fechaInforme } from "../informe";
import { isoLocal } from "./fechas";
import { nominaDelMes } from "./nomina";

export { isoLocal };

const num = (v) => Number(v) || 0;
const DIA_MS = 24 * 60 * 60 * 1000;

export const sumarDias = (iso, n) => {
  const [a, m, d] = iso.split("-").map(Number);
  return isoLocal(new Date(a, m - 1, d + n));
};

export const moverMes = (mes, n) => {
  const [a, m] = mes.split("-").map(Number);
  return isoLocal(new Date(a, m - 1 + n, 1)).slice(0, 7);
};

export const plata = (n) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(n)).toLocaleString("es-AR")}`;

// ─── Intranet ────────────────────────────────────────────────────────────────

// Facturación de cada negocio en el mes, contra el mes anterior hasta el mismo día.
// En el mes en curso el corte es el último día cargado: así no se compara un mes
// a medio cargar contra uno completo.
export function facturacionPorNegocio(registros, negocios, mes, hoy = isoLocal()) {
  const anterior = moverMes(mes, -1);
  const filas = registros.map(r => ({ negocio: r.negocio, fecha: fechaInforme(r.fecha), total: num(r.totalDia) }));
  return negocios.map(negocio => {
    const propias = filas.filter(f => f.negocio === negocio && f.fecha);
    const delMes = propias.filter(f => f.fecha.startsWith(mes));
    const ultima = delMes.reduce((max, f) => (f.fecha > max ? f.fecha : max), "");
    const corte = mes === hoy.slice(0, 7) ? ultima.slice(8) : "31";
    const previo = corte
      ? propias.filter(f => f.fecha.startsWith(anterior) && f.fecha.slice(8) <= corte).reduce((s, f) => s + f.total, 0)
      : 0;
    const total = delMes.reduce((s, f) => s + f.total, 0);
    return { negocio, total, previo, ultima, variacion: previo > 0 && ultima ? (total - previo) / previo : null };
  });
}

export const mesesHasta = (mes, n) => Array.from({ length: n }, (_, i) => moverMes(mes, i - n + 1));

// Total por mes de uno o varios negocios.
export function totalesPorMes(registros, negocios, meses) {
  const totales = Object.fromEntries(meses.map(m => [m, 0]));
  registros.forEach(r => {
    const m = fechaInforme(r.fecha).slice(0, 7);
    if (m in totales && negocios.includes(r.negocio)) totales[m] += num(r.totalDia);
  });
  return meses.map(m => totales[m]);
}

// Los 12 meses del año de "mes" contra el año anterior; null en los meses que no llegaron.
export function evolucionAnual(registros, negocio, mes, hoy = isoLocal()) {
  const anio = Number(mes.slice(0, 4));
  const de = (a) => {
    const meses = mesesHasta(`${a}-12`, 12);
    return totalesPorMes(registros, [negocio], meses).map((v, i) => (meses[i] > hoy.slice(0, 7) ? null : v));
  };
  const actual = de(anio);
  return { anio, actual, anterior: de(anio - 1), total: actual.reduce((s, v) => s + (v || 0), 0) };
}

// Promedio por día de la semana (lunes primero), contando solo los días con carga.
export function promedioSemanal(registros, negocio, meses) {
  const porDia = {};
  registros.forEach(r => {
    const f = fechaInforme(r.fecha);
    if (r.negocio === negocio && meses.includes(f.slice(0, 7))) porDia[f] = (porDia[f] || 0) + (num(r.totalDia));
  });
  const suma = Array(7).fill(0), veces = Array(7).fill(0);
  Object.entries(porDia).forEach(([f, total]) => {
    const [a, m, d] = f.split("-").map(Number);
    const i = (new Date(a, m - 1, d).getDay() + 6) % 7;
    suma[i] += total; veces[i] += 1;
  });
  return suma.map((s, i) => (veces[i] ? s / veces[i] : null));
}

// Un valor por día; null en los días sin carga, para que la línea no caiga a cero.
export function facturacionDiaria(registros, negocio, mes) {
  const [a, m] = mes.split("-").map(Number);
  const dias = Array(new Date(a, m, 0).getDate()).fill(null);
  registros.forEach(r => {
    const f = fechaInforme(r.fecha);
    if (r.negocio !== negocio || !f.startsWith(mes)) return;
    const i = Number(f.slice(8)) - 1;
    dias[i] = (dias[i] || 0) + (num(r.totalDia));
  });
  return dias;
}

// ─── SisteBar ────────────────────────────────────────────────────────────────
// Mismas reglas que SisteBar (usePnL.js, pagos.js, CuentasAPagar.jsx y
// CuentasCorrientes.jsx). Si cambian allá, hay que cambiarlas acá.

const sumaMontos = (lista) => (Array.isArray(lista) ? lista : []).reduce((s, p) => s + num(p.monto), 0);

export function saldoCompra(c) {
  const pagado = Array.isArray(c.pagos) && c.pagos.length
    ? sumaMontos(c.pagos)
    : c.estado === "pagado" ? num(c.total) : 0;
  return num(c.total) - pagado;
}

// Mismo criterio que normMedio en CierresCaja.jsx, con los nombres de la intranet.
function medioDe(texto) {
  const t = String(texto || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const par = [["efect", "Efectivo"], ["debito", "Débito"], ["credito", "Crédito"], ["prepaga", "Prepaga"], ["qr", "QR"], ["transfer", "Transferencia"]]
    .find(([parte]) => t.includes(parte));
  return par ? par[1] : "Otros";
}

export const BARES = [{ id: "terrazas", nombre: "Terrazas" }, { id: "popular", nombre: "El Popular" }];
export const esBar = (negocio) => BARES.some(b => b.nombre === negocio);

// Las ventas de los bares se cargan en SisteBar. La historia que ya estaba en la intranet
// queda como está: SisteBar sigue desde el día posterior a la última carga de cada bar.
// Suma lo mismo que la pantalla "Cierres de caja": cierres más cobros de eventos.
export function combinarRegistros(propios, datos) {
  if (!datos) return propios;
  const entero = (v) => Math.round(num(v));
  const nuevos = BARES.flatMap(({ id: local, nombre: negocio }) => {
    const ultima = propios.filter(r => r.negocio === negocio).reduce((max, r) => {
      const f = fechaInforme(r.fecha);
      return f > max ? f : max;
    }, "");
    const armar = (iso, i, tipo, medios, total) => ({
      id: `sistebar-${local}-${tipo}-${i}`, deSistebar: true, negocio,
      fecha: iso.split("-").reverse().join("/"), totalDia: entero(total), ...medios,
    });
    const cierres = datos.cierresCaja.filter(c => c.local === local).map((c, i) => armar(comoIso(c.fecha).slice(0, 10), i, "caja", {
      Efectivo: entero(c.efectivo), "Débito": entero(c.debito), "Crédito": entero(c.credito), Prepaga: entero(c.prepaga), QR: entero(c.qr),
      Transferencia: entero(c.transferencia), Otros: entero(c.otrosMonto), "Cuenta corriente": entero(c.cuentaCorriente),
    }, c.total));
    const cobros = datos.eventos.filter(e => e.local === local).flatMap(e => e.cobros || [])
      .map((c, i) => armar(comoIso(c.fecha).slice(0, 10), i, "evento", { [medioDe(c.formaPago)]: entero(c.monto) }, c.monto));
    return [...cierres, ...cobros].filter(r => fechaInforme(r.fecha) > ultima);
  });
  return [...propios, ...nuevos];
}

// Facturación para el panel: en los bares es la misma "Ventas" del Consolidado de SisteBar
// (cajas + cuentas corrientes a mano + viandas + eventos). Lo de la intranet queda solo para
// los días anteriores al primer cierre de SisteBar y los posteriores al último.
export function facturacionPanel(registros, datos) {
  const propios = registros.filter(r => !r.deSistebar);
  if (!datos) return registros;
  const dia = (f) => comoIso(f).slice(0, 10);
  return BARES.reduce((lista, { id: local, nombre: negocio }) => {
    const del = (coleccion) => datos[coleccion].filter(x => x.local === local);
    const fechas = del("cierresCaja").map(c => dia(c.fecha)).filter(Boolean).sort();
    if (!fechas.length) return lista;
    // Si hubiera un cierre suelto de mucho antes, no cuenta: se parte del último tramo sin meses vacíos.
    const ultima = fechas[fechas.length - 1];
    let mes = ultima.slice(0, 7);
    while (fechas.some(f => f.startsWith(moverMes(mes, -1)))) mes = moverMes(mes, -1);
    const primera = fechas.find(f => f.startsWith(mes));
    const ventas = [
      ...del("cierresCaja").map(c => [c.fecha, c.total]),
      ...del("cuentasCorrientesVentas").filter(r => r.origen !== "cierre").map(r => [r.fecha, r.importe]),
      ...del("viandas").map(v => [v.fecha, v.total]),
      ...del("eventos").map(e => [e.fecha, e.total]),
    ].map(([f, total]) => ({ negocio, fecha: dia(f), totalDia: num(total) })).filter(v => v.fecha >= primera)
      .map(v => ({ ...v, fecha: v.fecha.split("-").reverse().join("/") }));
    const deIntranet = (r) => { const f = fechaInforme(r.fecha); return f < primera || f > ultima; };
    return [...lista.filter(r => r.negocio !== negocio || deIntranet(r)), ...ventas];
  }, propios);
}

const comoIso = (f) => (typeof f === "string" ? f : f?.toDate?.()?.toISOString() ?? "");

function deudasDe(datos, local, ahora) {
  return datos.compras
    .filter(c => c.local === local && !c.ncAplicada && Math.abs(saldoCompra(c)) > 0.01)
    .map(c => {
      const iso = comoIso(c.vencimiento || c.fecha).slice(0, 10);
      const [a, m, d] = iso.split("-").map(Number);
      const dias = d ? Math.trunc((new Date(a, m - 1, d) - ahora) / DIA_MS) : null;
      return { proveedor: c.proveedor || "Sin proveedor", saldo: saldoCompra(c), dias };
    });
}

export const PLAZOS = ["Vencido hace más de 30 días", "Vencido hasta 30 días", "Vence en 7 días", "Vence en 8 a 30 días", "Más adelante o sin fecha"];
export function deudaPorPlazo(datos, local, ahora = new Date()) {
  const totales = Array(PLAZOS.length).fill(0);
  deudasDe(datos, local, ahora).filter(d => d.saldo > 0).forEach(({ dias, saldo }) => {
    totales[dias == null ? 4 : dias < -30 ? 0 : dias < 0 ? 1 : dias <= 7 ? 2 : dias <= 30 ? 3 : 4] += saldo;
  });
  return totales;
}

export function resumenBar(datos, local, mes, ahora = new Date()) {
  const enMes = (f) => comoIso(f).startsWith(mes);
  const suma = (lista, valor) => lista.reduce((s, x) => s + num(valor(x)), 0);
  const del = (coleccion) => datos[coleccion].filter(x => x.local === local);

  const cierres = del("cierresCaja").filter(c => enMes(c.fecha));
  const viandas = del("viandas");
  const eventos = del("eventos");
  const cuentas = del("cuentasCorrientesVentas");

  const cajas = suma(cierres, c => c.total);
  const ventas = cajas
    + suma(cuentas.filter(r => r.origen !== "cierre" && enMes(r.fecha)), r => r.importe)
    + suma(viandas.filter(v => enMes(v.fecha)), v => v.total)
    + suma(eventos.filter(e => enMes(e.fecha)), e => e.total);
  const cobrado = cajas - suma(cierres, c => c.cuentaCorriente)
    + suma(eventos, e => sumaMontos((e.cobros || []).filter(c => enMes(c.fecha))))
    + suma(viandas.filter(v => v.estado === "cobrada" && enMes(v.fechaCobro)), v => v.total)
    + suma(cuentas.filter(r => r.estado === "cobrada" && enMes(r.fechaCobro)), r => r.importe);

  const deudas = deudasDe(datos, local, ahora);
  const positivas = deudas.filter(d => d.saldo > 0 && d.dias != null);
  const porProveedor = {};
  deudas.forEach(d => { porProveedor[d.proveedor] = (porProveedor[d.proveedor] || 0) + d.saldo; });

  // Como en el Consolidado: gremio y cargas sociales se cuentan con los sueldos.
  const comprasMes = del("compras").filter(c => enMes(c.fecha));
  const esDeSueldos = (c) => c.tipo === "gasto" && /gremio|uthgra|carga|social/i.test(`${c.categoria || ""} ${c.subcategoria || ""}`);
  const compras = suma(comprasMes.filter(c => !esDeSueldos(c)), c => c.total);
  const sueldos = nominaDelMes(datos, local, mes) + suma(comprasMes.filter(esDeSueldos), c => c.total);

  return {
    ventas,
    cobrado,
    compras,
    sueldos,
    egresos: compras + sueldos,
    resultado: ventas - compras - sueldos,
    debe: suma(deudas, d => d.saldo),
    vencido: suma(positivas.filter(d => d.dias < 0), d => d.saldo),
    semana: suma(positivas.filter(d => d.dias >= 0 && d.dias <= 7), d => d.saldo),
    porCobrar: suma(cuentas.filter(r => r.estado !== "cobrada"), r => num(r.importe) - sumaMontos(r.abonos))
      + suma(viandas.filter(v => v.estado !== "cobrada"), v => num(v.total) - sumaMontos(v.abonos)),
    proveedores: Object.entries(porProveedor)
      .map(([nombre, saldo]) => ({ nombre, saldo }))
      .filter(p => p.saldo > 0.01)
      .sort((x, y) => y.saldo - x.saldo),
  };
}

// ─── Athlon ──────────────────────────────────────────────────────────────────

// El mes elegido contra el anterior y contra el promedio de los 3 anteriores.
export function compararAthlon(meses, mes, campo) {
  const i = meses.findIndex(m => m.mes === mes);
  if (i < 0) return null;
  const actual = meses[i][campo];
  const previos = meses.slice(Math.max(0, i - 3), i).map(m => ({ mes: m.mes, valor: m[campo], dif: actual - m[campo] }));
  const contra = (base) => (base > 0 ? { base, dif: actual - base, pct: (actual - base) / base } : null);
  return {
    actual, previos,
    mesAnterior: previos.length ? contra(previos[previos.length - 1].valor) : null,
    promedio3: previos.length === 3 ? contra(previos.reduce((s, p) => s + p.valor, 0) / 3) : null,
  };
}

// ─── Agenda y links ──────────────────────────────────────────────────────────

export const ESTADOS = { por_hacer: "Por hacer", en_proceso: "En proceso", en_espera: "En espera", completada: "Completadas" };
export const estadoDe = (i) => (ESTADOS[i.estado] ? i.estado : i.hecho ? "completada" : "por_hacer");
// "hecho" se guarda junto con el estado para que las dos cosas nunca se contradigan.
export const cambioDeEstado = (estado, hoy = isoLocal()) => ({ estado, hecho: estado === "completada", completada: estado === "completada" ? hoy : "" });

// De más a menos urgente. Las tareas anteriores, sin prioridad guardada, quedan como normales.
export const PRIORIDADES = { urgente: "Urgente", importante: "Importante", normal: "Normal" };
export const prioridadDe = (i) => (PRIORIDADES[i.prioridad] ? i.prioridad : "normal");
const peso = (i) => (i.tipo === "pendiente" ? Object.keys(PRIORIDADES).indexOf(prioridadDe(i)) : 3); // notas e ideas, al final
export const ordenTareas = (x, y) => peso(x) - peso(y) || (x.fecha || "9999").localeCompare(y.fecha || "9999") || x.creado - y.creado;

// Lo que se ve al tocar un día. Los pendientes viejos sin tachar aparecen en hoy.
export function itemsDelDia(items, dia, hoy = isoLocal()) {
  const agenda = items.filter(i => i.tipo !== "link");
  return {
    atrasados: dia === hoy ? agenda.filter(i => i.tipo === "pendiente" && estadoDe(i) !== "completada" && i.fecha && i.fecha < hoy) : [],
    delDia: agenda.filter(i => i.fecha === dia),
  };
}

// Saca los links de un texto pegado. Si el renglón trae algo más, queda como título.
export function leerLinks(texto) {
  const vistos = new Set();
  return texto.split(/\n/).flatMap(renglon => {
    const urls = renglon.match(/https?:\/\/[^\s<>"]+/gi) || [];
    const titulo = urls.length === 1 ? renglon.replace(urls[0], "").replace(/^[\s\-–|:]+|[\s\-–|:]+$/g, "") : "";
    return urls.filter(u => {
      try { new URL(u); } catch { return false; }
      if (vistos.has(u)) return false;
      vistos.add(u);
      return true;
    }).map(url => ({ url, titulo }));
  });
}

export const esLinkSeguro = (url) => /^https?:\/\//i.test(url || "");

export function nombreLink({ titulo, url }) {
  if (titulo) return titulo;
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "") + (u.pathname === "/" ? "" : u.pathname);
  } catch { return url; }
}
