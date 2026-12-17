// 01B.4C (D-08) — Política de contraseñas en el cliente.
// Solo es una comprobación previa para orientar al usuario: la decisión es del
// backend (src/shared/autorizacion/politicaPassword.js), que responde 400
// PASSWORD_NO_CUMPLE con la lista de reglas incumplidas.
// Reglas ratificadas: P4-10 (≥ 15 caracteres) y Q-C3 (≤ 72 bytes, distinta de
// la actual, sin la cédula, sin reglas de composición). Se ignoran los
// espacios iniciales y finales, igual que en el servidor.

export const LONGITUD_MINIMA = 15;
export const MAXIMO_BYTES = 72;

export const MENSAJE_REGLA = Object.freeze({
  LONGITUD_MINIMA: `Debe tener al menos ${LONGITUD_MINIMA} caracteres.`,
  LONGITUD_MAXIMA: `Es demasiado larga (máximo ${MAXIMO_BYTES} bytes; unos ${MAXIMO_BYTES} caracteres sin tildes).`,
  IGUAL_A_LA_ACTUAL: "Debe ser distinta de la contraseña actual.",
  CONTIENE_CEDULA: "No puede contener su número de cédula.",
});

const normalizar = (v) => (typeof v === "string" ? v.trim() : "");
const bytes = (v) => new TextEncoder().encode(v).length;

/** Reglas incumplidas (lista vacía si cumple). */
export function reglasIncumplidas(nueva, { actual = null, cedula = null } = {}) {
  const v = normalizar(nueva);
  const reglas = [];
  if ([...v].length < LONGITUD_MINIMA) reglas.push("LONGITUD_MINIMA");
  if (bytes(v) > MAXIMO_BYTES) reglas.push("LONGITUD_MAXIMA");
  if (actual != null && normalizar(actual) !== "" && v === normalizar(actual)) reglas.push("IGUAL_A_LA_ACTUAL");
  const c = normalizar(cedula ?? "");
  if (c && v.includes(c)) reglas.push("CONTIENE_CEDULA");
  return reglas;
}

/** Texto para el usuario a partir de las reglas (propias o del 400 del backend). */
export function textoReglas(reglas) {
  return (reglas ?? []).map((r) => MENSAJE_REGLA[r] ?? r).join(" ");
}

/** Reglas del error del backend (400 PASSWORD_NO_CUMPLE), o null. */
export function reglasDelError(error) {
  const d = error?.response?.data;
  return error?.response?.status === 400 && d?.codigo === "PASSWORD_NO_CUMPLE" && Array.isArray(d.reglas)
    ? d.reglas
    : null;
}

export const AYUDA_POLITICA = `Al menos ${LONGITUD_MINIMA} caracteres, distinta de la actual y sin su número de cédula. Puede usar una frase.`;
