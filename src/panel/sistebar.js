// Conexión con la base de SisteBar. El panel SOLO LEE: acá no se escribe nada.
// Se entra con el usuario propio de SisteBar, así valen los permisos de allá.
import { getApps, initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, getDocs, getFirestore } from "firebase/firestore";

const config = {
  apiKey: "AIzaSyA1ygeESPfdfGd7O_w-rdcEuOCslOdbNf4",
  authDomain: "sistebar-2a947.firebaseapp.com",
  projectId: "sistebar-2a947",
  storageBucket: "sistebar-2a947.firebasestorage.app",
  messagingSenderId: "689633840433",
  appId: "1:689633840433:web:35b4f2b348c48703dd7410",
};

const COLECCIONES = ["cierresCaja", "viandas", "eventos", "cuentasCorrientesVentas", "compras",
  "empleados", "sueldosMensuales", "horarios", "pagos_semanales"];
const VIGENCIA_MS = 10 * 60 * 1000;
let guardado = null;

const app = () => getApps().find(a => a.name === "sistebar") || initializeApp(config, "sistebar");

export const escucharSesion = (cb) => onAuthStateChanged(getAuth(app()), cb);
export const conectar = (email, clave) => signInWithEmailAndPassword(getAuth(app()), email, clave);
export const desconectar = () => { guardado = null; return signOut(getAuth(app())); };

// Guarda lo leído unos minutos para no bajar todo cada vez que se vuelve al panel.
export async function traerDatos(forzar = false) {
  if (!forzar && guardado && Date.now() - guardado.hora < VIGENCIA_MS) return guardado;
  const db = getFirestore(app());
  const partes = await Promise.all(COLECCIONES.map(c => getDocs(collection(db, c))));
  const datos = {};
  partes.forEach((p, i) => { datos[COLECCIONES[i]] = p.docs.map(d => ({ ...d.data(), id: d.id })); });
  guardado = { datos, hora: Date.now() };
  return guardado;
}
