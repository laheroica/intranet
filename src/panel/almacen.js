// Agenda, notas y links: colección "panel" de la intranet (solo admin, ver firestore.rules).
import { addDoc, collection, deleteDoc, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

const CLAVE = "panel-prueba";
// Probando en la compu, si los permisos todavía no están publicados, se guarda en el
// navegador. En la versión publicada nunca pasa: ahí se muestra el error.
let modoPrueba = false;
let avisar = () => {};

const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch { return []; } };
const grabar = (items) => { localStorage.setItem(CLAVE, JSON.stringify(items)); avisar(items); };

export function escuchar(alCambiar, alFallar) {
  return onSnapshot(collection(db, "panel"),
    (snap) => { modoPrueba = false; alCambiar(snap.docs.map(d => ({ ...d.data(), id: d.id })), false); },
    (error) => {
      if (process.env.NODE_ENV === "development" && error.code === "permission-denied") {
        modoPrueba = true;
        avisar = (items) => alCambiar(items, true);
        avisar(leer());
      } else alFallar(error);
    });
}

export async function crear(datos) {
  const item = { ...datos, creado: Date.now() };
  if (modoPrueba) return grabar([...leer(), { ...item, id: `${Date.now()}-${Math.random()}` }]);
  return addDoc(collection(db, "panel"), item);
}

export async function cambiar(id, datos) {
  if (modoPrueba) return grabar(leer().map(i => (i.id === id ? { ...i, ...datos } : i)));
  return updateDoc(doc(db, "panel", id), datos);
}

export async function borrar(id) {
  if (modoPrueba) return grabar(leer().filter(i => i.id !== id));
  return deleteDoc(doc(db, "panel", id));
}
