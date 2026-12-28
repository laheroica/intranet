// Costo de sueldos de un mes, con las mismas reglas que SisteBar (src/lib/nomina.js,
// tarifas.js y rrhhMes.js). Si cambian allá, hay que cambiarlas acá.
import { isoLocal } from "./fechas";

const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const esFijo = (emp) => emp.tipoSueldo === "A" || emp.tipoSueldo === "B";
const coefDe = (h) => (num(h.coefFeriado) > 0 ? num(h.coefFeriado) : h.esFeriado ? 1.5 : 1);
const horas = (lista) => r2(lista.reduce((s, h) => s + num(h.horasTrabajadas), 0));

function lunesDe(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return isoLocal(new Date(a, m - 1, d - ((new Date(a, m - 1, d).getDay() + 6) % 7)));
}

// La tarifa más reciente con "desde" hasta esa fecha; antes de la primera, la más antigua.
function vigente(historial, fecha) {
  const lista = (Array.isArray(historial) ? historial : []).filter(t => t?.desde).sort((a, b) => a.desde.localeCompare(b.desde));
  return lista.filter(t => t.desde <= fecha).pop() || lista[0] || null;
}

function valorHora(emp, fecha, funcion) {
  const segunda = funcion === 1;
  const v = vigente(emp.tarifas, fecha)?.[segunda ? "valor2" : "valor"];
  return v != null && v !== "" ? num(v) : num(segunda ? emp.valorHora2 : emp.valorHora);
}

// Una semana partida entre dos meses cuenta solo los días de este mes.
function abonoSemana(emp, inicio, semana, delMes) {
  if (!esFijo(emp)) return delMes.reduce((s, h) => s + num(h.horasTrabajadas) * valorHora(emp, h.fecha, h.funcIndex ?? 0) * coefDe(h), 0);
  const total = horas(semana), meta = num(emp.horasSemanales);
  const extra = meta > 0 ? Math.max(0, r2(total - meta)) : 0;
  return total > 0 ? extra * (horas(delMes) / total) * valorHora(emp, inicio, 0) : 0;
}

function enNomina(emp, mes, registro) {
  if (registro?.monto != null) return true;
  if (emp.fechaEgreso && emp.fechaEgreso.slice(0, 7) < mes) return false;
  if (emp.fechaIngreso && emp.fechaIngreso.slice(0, 7) > mes) return false;
  return emp.activo !== false;
}

// Sueldos + bonos + horas + aguinaldo de un bar.
export function nominaDelMes(datos, local, mes) {
  const horarios = datos.horarios.filter(h => h.local === local && num(h.horasTrabajadas) > 0);
  const pagos = datos.pagos_semanales.filter(p => p.local === local);
  const primero = `${mes}-01`;
  return datos.empleados.filter(e => e.local === local || e.local === "ambos" || !e.local).reduce((total, emp) => {
    const registro = datos.sueldosMensuales.find(s => s.empleadoId === emp.id && s.mesPeriodo === mes);
    let costo = num(registro?.aguinaldo);
    if (enNomina(emp, mes, registro)) {
      if (esFijo(emp)) costo += registro?.monto != null ? num(registro.monto) : num((vigente(emp.sueldosFijos, primero) || { monto: emp.sueldoFijo }).monto);
      if (emp.bonoMensual === true) costo += num((vigente(emp.bonosHist, primero) || { monto: emp.bono }).monto);
    }
    const semanas = {};
    horarios.filter(h => h.empleadoId === emp.id).forEach(h => {
      const inicio = h.semanaInicio || lunesDe(h.fecha);
      (semanas[inicio] = semanas[inicio] || []).push(h);
    });
    Object.entries(semanas).forEach(([inicio, semana]) => {
      const delMes = semana.filter(h => (h.fecha || "").startsWith(mes));
      if (!delMes.length) return;
      const pago = pagos.find(p => p.empleadoId === emp.id && p.semanaInicio === inicio);
      costo += pago?.pagado && delMes.length === semana.length ? num(pago.abono) : abonoSemana(emp, inicio, semana, delMes);
    });
    return total + costo;
  }, 0);
}
