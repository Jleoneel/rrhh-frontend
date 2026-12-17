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
  // 01B.4C (P4-10): credencial temporal no vigente (403 del backend).
  CREDENCIAL_TEMPORAL_CADUCADA:
    "Tu credencial temporal no está vigente. Solicita una nueva a la Unidad de Administración del Talento Humano.",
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

// 01B.4C (D-08): una sesión cuya cuenta debe cambiar la contraseña solo puede
// cambiarla o cerrarse; el resto de rutas responde 403 CAMBIO_PASSWORD_REQUERIDO.
export const CODIGO_CAMBIO_REQUERIDO = "CAMBIO_PASSWORD_REQUERIDO";
export const CODIGO_CREDENCIAL_CADUCADA = "CREDENCIAL_TEMPORAL_CADUCADA";
export const EVENTO_CAMBIO_REQUERIDO = "sith:cambio-password-requerido";

/** Clasifica un error HTTP de la sesión restringida: "CAMBIO" | "CADUCADA" | null. */
export function restriccionDeSesion(error) {
  if (error?.response?.status !== 403) return null;
  const codigo = error.response.data?.codigo;
  if (codigo === CODIGO_CAMBIO_REQUERIDO) return "CAMBIO";
  if (codigo === CODIGO_CREDENCIAL_CADUCADA) return "CADUCADA";
  return null;
}

/**
 * Marca en la sesión local que la cuenta debe cambiar su contraseña y avisa a
 * la aplicación (AuthProvider muestra el modal obligatorio). Idempotente.
 */
export function senalarCambioRequerido(almacen = localStorage, destino = window) {
  let usuario = null;
  try {
    usuario = JSON.parse(almacen.getItem("user"));
  } catch {
    usuario = null;
  }
  if (!usuario || usuario.debe_cambiar_password === true) return false;
  almacen.setItem("user", JSON.stringify({ ...usuario, debe_cambiar_password: true }));
  destino.dispatchEvent(new Event(EVENTO_CAMBIO_REQUERIDO));
  return true;
}

/** Mensaje pendiente para el login (se muestra una sola vez). */
export function consumirMotivo() {
  const motivo = sessionStorage.getItem(CLAVE_MOTIVO);
  sessionStorage.removeItem(CLAVE_MOTIVO);
  return motivo ? MENSAJES_FIN_SESION[motivo] ?? null : null;
}

/**
 * 01B.4C (observación 1 de Codex): cierre tras el cambio OBLIGATORIO de
 * contraseña. El backend ya revocó todas las sesiones de la cuenta (T8), así
 * que la sesión local NO se marca como no restringida: la aplicación nunca
 * monta páginas ni abre SSE con el token revocado. Se informa del éxito y se
 * cierra la sesión local (también si el aviso falla).
 */
export async function finalizarCambioObligatorio({ notificarExito, cerrarSesionLocal }) {
  try {
    await notificarExito();
  } finally {
    cerrarSesionLocal("PASSWORD_CAMBIADA");
  }
}
