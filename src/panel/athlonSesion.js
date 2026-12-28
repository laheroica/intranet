const pedir = async (opciones) => {
  const r = await fetch("/api/athlon", { credentials: "same-origin", ...opciones });
  if (r.ok) return r.json();
  const { error } = await r.json().catch(() => ({}));
  throw Object.assign(new Error(error || "error"), { estado: r.status });
};
const enviar = (datos) => pedir({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });

export const entrarAthlon = (usuario, clave) => enviar({ accion: "entrar", usuario, clave });
export const salirAthlon = () => enviar({ accion: "salir" });
// null = hay que conectarse
export const leerAthlon = () => pedir().catch(e => { if (e.estado === 401) return null; throw e; });
