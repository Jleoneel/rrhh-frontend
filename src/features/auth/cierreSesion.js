// 01B.3 — Cierre de sesión (T3) en el cliente. Lógica pura (sin React ni
// Vite) para poder probarla de forma aislada (test/sesion-cliente.test.js).
//
// T3: el servidor cierra ÚNICAMENTE la sesión del token enviado. Por eso:
// - borrar los datos locales NO revoca nada en el servidor;
// - iniciar otra sesión y cerrarla NO cierra la anterior (es otra sesión).
// Si el servidor no confirma el cierre, el token se conserva donde ya estaba
// (para poder reintentar con ESA sesión) y se informa con exactitud: la
// sesión sigue activa hasta su vencimiento, salvo que se invalide por una vía
// que sí la alcance (cambio de contraseña, T8; revocación por la UATH, T9).

export const CIERRE = Object.freeze({
  /** El servidor revocó esta sesión (204). */
  CONFIRMADO: "CONFIRMADO",
  /** El servidor indica que la sesión ya no era válida (401): nada que revocar. */
  YA_NO_VALIDA: "YA_NO_VALIDA",
  /** Sin confirmación (red, 503, otro error): la sesión puede seguir activa. */
  NO_CONFIRMADO: "NO_CONFIRMADO",
});

const CLAVES_LOCALES = ["token", "user"];

/** Fecha de vencimiento (claim `exp`) del token, sin verificarlo; null si no se puede leer. */
export function vencimientoDelToken(token) {
  try {
    const parte = String(token).split(".")[1];
    if (!parte) return null;
    const json = JSON.parse(atob(parte.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parte.length / 4) * 4, "=")));
    return Number.isFinite(json.exp) ? new Date(json.exp * 1000) : null;
  } catch {
    return null;
  }
}

/** Pide al servidor revocar la sesión de `token`. `enviar(token)` hace la petición. */
export async function solicitarCierre(token, enviar) {
  if (!token) return CIERRE.YA_NO_VALIDA;
  try {
    await enviar(token);
    return CIERRE.CONFIRMADO;
  } catch (error) {
    return error?.response?.status === 401 ? CIERRE.YA_NO_VALIDA : CIERRE.NO_CONFIRMADO;
  }
}

/** Borra los datos de sesión de ESTE equipo (no afecta al servidor). */
export function borrarDatosLocales(almacen, almacenSesion) {
  for (const k of CLAVES_LOCALES) almacen.removeItem(k);
  almacenSesion?.removeItem("p12_warning_shown");
}

/**
 * Cierre completo: primero el servidor; los datos locales solo se borran si
 * la sesión quedó cerrada (o ya no era válida). Si no hubo confirmación, NO
 * se borra nada: la decisión es del usuario (reintentar o cerrar solo aquí).
 */
export async function cerrarSesion({ almacen, almacenSesion, enviar }) {
  const token = almacen.getItem("token");
  const vence = vencimientoDelToken(token);
  const resultado = await solicitarCierre(token, enviar);
  if (resultado !== CIERRE.NO_CONFIRMADO) borrarDatosLocales(almacen, almacenSesion);
  return { resultado, vence };
}

const hora = (fecha) =>
  fecha instanceof Date && !Number.isNaN(fecha.getTime())
    ? fecha.toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" })
    : null;

const VIAS_EFECTIVAS =
  "Para invalidarla antes: inicia sesión y cambia tu contraseña (eso cierra todas tus sesiones) " +
  "o solicita a la UATH que revoque tus sesiones.";

/** Aviso cuando el servidor no confirmó el cierre (la sesión local sigue intacta). */
export function avisoCierreNoConfirmado(vence) {
  const h = hora(vence);
  return {
    titulo: "No se pudo cerrar la sesión en el servidor",
    texto:
      `Tu sesión sigue activa en el servidor${h ? ` hasta el ${h}` : " hasta su vencimiento"}. ` +
      "Puedes reintentar el cierre ahora o borrar solo los datos de este equipo.",
  };
}

/** Aviso tras borrar solo los datos locales sin confirmación del servidor. */
export function avisoCierreSoloLocal(vence) {
  const h = hora(vence);
  return {
    titulo: "Datos de sesión borrados solo en este equipo",
    texto:
      `La sesión NO se cerró en el servidor y seguirá siendo válida${h ? ` hasta el ${h}` : " hasta su vencimiento"}. ` +
      VIAS_EFECTIVAS,
  };
}
