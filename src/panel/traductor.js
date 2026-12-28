// Traductor que traen Chrome y Edge: gratis, y el texto no sale de la computadora.
// La primera vez hay que apretar un botón para que el navegador baje el idioma.
import { useEffect, useState } from "react";

const IDIOMAS = { sourceLanguage: "en", targetLanguage: "es" };
const hechas = new Map();
let traductor = null;
let estado = "buscando"; // buscando | no | falta | bajando | listo
const oyentes = new Set();
const pasar = (nuevo) => { estado = nuevo; oyentes.forEach(f => f(nuevo)); };

async function preparar() {
  try { traductor = await window.Translator.create(IDIOMAS); pasar("listo"); }
  catch { pasar("falta"); }
}
export function activarTraductor() { pasar("bajando"); return preparar(); }

let revisado = false;
async function revisar() {
  if (revisado) return;
  revisado = true;
  try {
    const hay = "Translator" in window ? await window.Translator.availability(IDIOMAS) : "unavailable";
    if (hay === "available") await preparar(); else pasar(hay === "unavailable" ? "no" : "falta");
  } catch { pasar("no"); }
}

export function useTraductor() {
  const [e, setE] = useState(estado);
  useEffect(() => { oyentes.add(setE); setE(estado); revisar(); return () => { oyentes.delete(setE); }; }, []);
  return e;
}

// Solo las notas de la versión gratis vienen en otro idioma; las demás ya están en español.
const necesita = (n) => n.modo === "titular" && n.idioma === "en";
export function useNota(nota) {
  const e = useTraductor();
  const [t, setT] = useState(hechas.get(nota.id));
  useEffect(() => {
    let vivo = true;
    setT(hechas.get(nota.id));
    if (e !== "listo" || !necesita(nota) || hechas.has(nota.id)) return undefined;
    (async () => {
      try {
        const lista = { titulo: await traductor.translate(nota.titulo), bajada: nota.bajada && await traductor.translate(nota.bajada) };
        hechas.set(nota.id, lista);
        if (vivo) setT(lista);
      } catch { /* queda el original */ }
    })();
    return () => { vivo = false; };
  }, [e, nota]);
  return t ? { ...nota, ...t, traducida: true } : { ...nota, enIngles: necesita(nota) };
}
