import { useCallback, useEffect, useState } from "react";
import { escucharSesion, traerDatos } from "./sistebar";

const CADA_MS = 30 * 60 * 1000;

// Lee SisteBar al entrar, cada media hora y al volver a la pestaña.
export function useSistebar(activo) {
  const [sesion, setSesion] = useState(undefined);
  const [lectura, setLectura] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const actualizar = useCallback(async (forzar = false) => {
    setCargando(true);
    try { setLectura(await traerDatos(forzar)); setError(""); }
    catch (e) { setError(`No se pudo leer SisteBar (${e.code || "error"}).`); }
    finally { setCargando(false); }
  }, []);

  useEffect(() => {
    if (!activo) { setLectura(null); return undefined; }
    return escucharSesion(u => {
      setSesion(u || null);
      if (u) actualizar(); else setLectura(null);
    });
  }, [activo, actualizar]);

  useEffect(() => {
    if (!sesion || !activo) return undefined;
    const alVolver = () => { if (document.visibilityState === "visible") actualizar(); };
    const reloj = setInterval(alVolver, CADA_MS);
    document.addEventListener("visibilitychange", alVolver);
    return () => { clearInterval(reloj); document.removeEventListener("visibilitychange", alVolver); };
  }, [sesion, activo, actualizar]);

  return { sesion, lectura, cargando, error, actualizar };
}
