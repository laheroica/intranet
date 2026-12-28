import React, { useState } from "react";

export default function Conectar({ sistema, motivo, usuario, conectar, explicar }) {
  const [quien, setQuien] = useState("");
  const [clave, setClave] = useState("");
  const [estado, setEstado] = useState("");
  const enviar = async (e) => {
    e.preventDefault();
    setEstado("Conectando…");
    try { await conectar(quien.trim(), clave); setClave(""); setEstado(""); }
    catch (err) { setEstado(explicar(err)); }
  };
  return (
    <form className="p-conectar" onSubmit={enviar}>
      <p>{motivo}</p>
      <input type={usuario === "Email" ? "email" : "text"} required autoCapitalize="none" placeholder={`${usuario} de ${sistema}`} autoComplete="username" value={quien} onChange={e => setQuien(e.target.value)} />
      <input type="password" required placeholder={`Contraseña de ${sistema}`} autoComplete="current-password" value={clave} onChange={e => setClave(e.target.value)} />
      <button className="p-boton p-principal">Conectar {sistema}</button>
      {estado && <span role="status">{estado}</span>}
    </form>
  );
}
