// Guarda el diario en la base de la intranet con un usuario propio que solo puede
// escribir noticias (ver firestore.rules): no ve facturación ni tareas, y no puede tocar
// los estados que elige Álvaro (colección diarioEstados).
const { getApps, initializeApp } = require("firebase/app");
const { getAuth, signInWithEmailAndPassword } = require("firebase/auth");
const fs = require("firebase/firestore");
const config = require("./firebaseConfig");

module.exports = async function almacenFirestore() {
  const app = getApps().find(a => a.name === "diario") || initializeApp(config, "diario");
  await signInWithEmailAndPassword(getAuth(app), process.env.DIARIO_USUARIO, process.env.DIARIO_CLAVE);
  const db = fs.getFirestore(app);
  const suelto = (nombre) => fs.doc(db, "diario", nombre);
  const datos = async (ref) => (await fs.getDoc(ref)).data();
  return {
    ajustes: () => datos(suelto("ajustes")),
    marcas: async () => (await fs.getDocs(fs.query(fs.collection(db, "diarioEstados"), fs.orderBy("cambiada", "desc"), fs.limit(400)))).docs.map(d => d.data()),
    // "vistas" va aparte para que la pantalla no baje esa lista.
    estado: async () => ({ ...(await datos(suelto("estado"))), vistas: (await datos(suelto("vistas")))?.ids || {} }),
    guardarEstado: async ({ vistas: ids, ...cambio }) => {
      if (ids) await fs.setDoc(suelto("vistas"), { ids });
      await fs.setDoc(suelto("estado"), cambio, { merge: true });
    },
    recientes: async (desde) => (await fs.getDocs(fs.query(fs.collection(db, "noticias"), fs.where("fecha", ">=", desde)))).docs.map(d => d.data()),
    guardar: (n) => fs.setDoc(fs.doc(db, "noticias", n.id), n),
    sumarFuentes: (id, fuentes, modificada) => fs.updateDoc(fs.doc(db, "noticias", id), { fuentes, modificada }),
    registrar: (c) => fs.setDoc(fs.doc(db, "diarioCorridas", String(c.inicio)), c),
  };
};
