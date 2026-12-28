// Diario en Firestore: "noticias" (solo lectura acá), "diarioEstados" (lo que marca Álvaro),
// "diario/ajustes" y "diarioCorridas". Probando en la compu, si los permisos no están
// publicados, usa el archivo local de setupProxy.js y guarda las marcas en el navegador.
import { collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, startAfter, where } from "firebase/firestore";
import { auth, db } from "../firebase";

const CLAVE = "diario-prueba";
const VISITA = "diario-visita";
const PAGINA = 100;
let modoPrueba = false;
let refrescar = () => {};

const local = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
const grabarLocal = (cambio) => { localStorage.setItem(CLAVE, JSON.stringify({ ...local(), ...cambio })); return refrescar(); };
const pedirLocal = async () => (await fetch("/api/noticias")).json();
const porFecha = (l) => l.sort((a, b) => b.fecha - a.fecha);

export function escucharDiario(alCambiar, alFallar) {
  let vivo = true, avisado = false;
  const d = { noticias: null, marcas: null, ajustes: undefined, estado: undefined };
  const avisar = () => { if (vivo && d.noticias && d.marcas && d.ajustes !== undefined && d.estado !== undefined) alCambiar({ ...d }); };
  const fallar = (error) => {
    if (!vivo || avisado) return;
    avisado = true;
    if (process.env.NODE_ENV !== "development" || error.code !== "permission-denied") { alFallar(error); return; }
    modoPrueba = true;
    refrescar = async () => {
      const r = await pedirLocal(), l = local();
      Object.assign(d, { noticias: porFecha(r.noticias), estado: r.estado, marcas: l.marcas || {}, ajustes: l.ajustes || null });
      avisar();
    };
    refrescar().catch(alFallar);
  };
  const cortes = [
    onSnapshot(query(collection(db, "noticias"), orderBy("fecha", "desc"), limit(200)), s => { d.noticias = s.docs.map(x => x.data()); avisar(); }, fallar),
    onSnapshot(collection(db, "diarioEstados"), s => { d.marcas = Object.fromEntries(s.docs.map(x => [x.id, x.data()])); avisar(); }, fallar),
    onSnapshot(doc(db, "diario", "ajustes"), s => { d.ajustes = s.data() || null; avisar(); }, fallar),
    onSnapshot(doc(db, "diario", "estado"), s => { d.estado = s.data() || {}; avisar(); }, fallar),
  ];
  return () => { vivo = false; cortes.forEach(c => c()); };
}

// Una página del archivo completo, de la más nueva a la más vieja.
export async function traerPagina({ desde, hasta, despuesDe }) {
  if (modoPrueba) {
    const todas = porFecha((await pedirLocal()).noticias).filter(n => (!desde || n.fecha >= desde) && (!hasta || n.fecha <= hasta));
    const i = despuesDe ? todas.findIndex(n => n.id === despuesDe.id) + 1 : 0;
    return { noticias: todas.slice(i, i + PAGINA), hayMas: i + PAGINA < todas.length, ultima: todas[i + PAGINA - 1] };
  }
  const partes = [orderBy("fecha", "desc")];
  if (desde) partes.push(where("fecha", ">=", desde));
  if (hasta) partes.push(where("fecha", "<=", hasta));
  if (despuesDe) partes.push(startAfter(despuesDe));
  const s = await getDocs(query(collection(db, "noticias"), ...partes, limit(PAGINA)));
  return { noticias: s.docs.map(x => x.data()), hayMas: s.docs.length === PAGINA, ultima: s.docs[s.docs.length - 1] };
}

// La marca guarda medio, categoría y etiquetas para poder aprender sin releer las noticias.
export async function marcar(nota, estado) {
  const { medio, categoria, etiquetas = [] } = nota;
  const marca = { estado, medio, categoria, etiquetas, cambiada: Date.now() };
  if (modoPrueba) {
    const { [nota.id]: _, ...otras } = local().marcas || {};
    return grabarLocal({ marcas: estado === "pendiente" ? otras : { ...otras, [nota.id]: marca } });
  }
  const ref = doc(db, "diarioEstados", nota.id);
  return estado === "pendiente" ? deleteDoc(ref) : setDoc(ref, marca);
}

export const guardarAjustes = (ajustes) => (modoPrueba ? grabarLocal({ ajustes }) : setDoc(doc(db, "diario", "ajustes"), ajustes));

export async function traerCorridas() {
  if (modoPrueba) return (await pedirLocal()).corridas.slice(0, 30);
  return (await getDocs(query(collection(db, "diarioCorridas"), orderBy("inicio", "desc"), limit(30)))).docs.map(x => x.data());
}

export async function pedirActualizacion() {
  const opciones = modoPrueba
    ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ajustes: local().ajustes || {}, marcas: Object.values(local().marcas || {}) }) }
    : { headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` } };
  const r = await fetch("/api/noticias", { method: "POST", ...opciones });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error("diario"), { motivo: d.error });
  if (modoPrueba) await refrescar();
  return d;
}

// Hora de la visita anterior: lo publicado después se marca como nuevo. Dura toda la sesión.
let visitaAnterior = null;
export function ultimaVisita() {
  if (visitaAnterior == null) {
    visitaAnterior = Number(localStorage.getItem(VISITA)) || 0;
    localStorage.setItem(VISITA, String(Date.now()));
  }
  return visitaAnterior;
}
