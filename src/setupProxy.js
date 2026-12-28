// Solo para probar en la compu: hace lo mismo que Vercel con la carpeta api/.
const express = require("express");
const athlon = require("../api/athlon");
const { actualizar } = require("../servidor/diario/motor");
const { crearIA } = require("../servidor/diario/ia");
const almacenLocal = require("../servidor/diario/almacenLocal");

module.exports = (app) => {
  app.use("/api/athlon", express.json(), athlon);
  // El diario local usa un archivo en vez de la base publicada.
  app.get("/api/noticias", (req, res) => {
    const { estado: { vistas, ...estado }, noticias, corridas } = almacenLocal().leer();
    res.json({ estado, noticias, corridas });
  });
  app.post("/api/noticias", express.json({ limit: "1mb" }), async (req, res) => {
    const { ajustes, marcas } = req.body || {};
    const ia = process.env.ANTHROPIC_API_KEY && ajustes?.usarIA ? crearIA({ modelo: ajustes.modelo }) : null;
    try { return res.json(await actualizar({ almacen: almacenLocal({ ajustes, marcas }), ia })); }
    catch (e) { console.error("diario:", e.message); return res.status(502).json({ error: "actualizacion" }); }
  });
};
