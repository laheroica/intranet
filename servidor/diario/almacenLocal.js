// Solo para probar en la compu: el diario queda en un archivo que no se sube. Los ajustes y
// los estados viven en el navegador y llegan con el pedido.
const fs = require("fs");
const path = require("path");
const ARCHIVO = path.join(__dirname, "..", "..", ".diario-local.json");

const leer = () => { try { return { corridas: [], ...JSON.parse(fs.readFileSync(ARCHIVO, "utf8")) }; } catch { return { estado: {}, noticias: [], corridas: [] }; } };
const grabar = (cambio) => { const d = leer(); cambio(d); fs.writeFileSync(`${ARCHIVO}.tmp`, JSON.stringify(d, null, 1)); fs.renameSync(`${ARCHIVO}.tmp`, ARCHIVO); };

module.exports = ({ ajustes = {}, marcas = [] } = {}) => ({
  leer,
  ajustes: async () => ajustes,
  marcas: async () => marcas,
  estado: async () => leer().estado,
  guardarEstado: async (datos) => grabar(d => { d.estado = { ...d.estado, ...datos }; }),
  recientes: async (desde) => leer().noticias.filter(n => n.fecha >= desde),
  guardar: async (n) => grabar(d => { d.noticias = [...d.noticias.filter(x => x.id !== n.id), n]; }),
  sumarFuentes: async (id, fuentes, modificada) => grabar(d => { Object.assign(d.noticias.find(n => n.id === id), { fuentes, modificada }); }),
  registrar: async (c) => grabar(d => { d.corridas = [c, ...d.corridas].slice(0, 100); }),
});
