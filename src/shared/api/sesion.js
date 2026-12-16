// 01B.3 — Fin de sesión coherente en el cliente (D-05).
// El backend responde 401 con `codigo` SESION_REVOCADA | SESION_EXPIRADA |
// SESION_INVALIDA cuando la sesión ya no es válida, y 503 con
// SESION_NO_VERIFICABLE cuando no puede verificarla (no es un cierre de sesión).

const CLAVE_MOTIVO = "sesion_motivo";

export const MENSAJES_FIN_SESION = {
  SESION_REVOCADA: "Tu sesión fue cerrada. Inicia sesión nuevamente.",
  SESION_EXPIRADA: "Tu sesión expiró. Inicia sesión nuevamente.",
  SESION_INVALIDA: "Tu sesión no es válida. Inicia sesión nuevamente.",
  PASSWORD_CAMBIADA: "Contraseña actualizada. Inicia sesión con tu nueva contraseña.",
};

export const esFinDeSesion = (codigo) =>
  typeof codigo === "string" && codigo in MENSAJES_FIN_SESION && codigo !== "PASSWORD_CAMBIADA";

export const esServicioNoDisponible = (error) =>
  error?.response?.status === 503 && error.response.data?.codigo === "SESION_NO_VERIFICABLE";

/** Borra la sesión local y recuerda el motivo para mostrarlo en el login. */
export function terminarSesionLocal(motivo) {
  localStorage.clear();
  sessionStorage.removeItem("p12_warning_shown");
  if (motivo) sessionStorage.setItem(CLAVE_MOTIVO, motivo);
}

// Cierre voluntario en curso (T3): mientras el usuario cierra su sesión, el
// aviso SSE «sesion-revocada» que provoca ese mismo cierre no debe tratarse
// como una revocación externa.
let cierreVoluntario = false;
export const marcarCierreVoluntario = (valor) => {
  cierreVoluntario = valor;
};
export const cierreVoluntarioEnCurso = () => cierreVoluntario;

/** Termina la sesión local y vuelve al login (recarga completa: cierra SSE y estado). */
export function irAlLogin(motivo) {
  terminarSesionLocal(motivo);
  if (window.location.pathname !== "/login") window.location.href = "/login";
}

/** Mensaje pendiente para el login (se muestra una sola vez). */
export function consumirMotivo() {
  const motivo = sessionStorage.getItem(CLAVE_MOTIVO);
  sessionStorage.removeItem(CLAVE_MOTIVO);
  return motivo ? MENSAJES_FIN_SESION[motivo] ?? null : null;
}
