// Único tipo de permiso que descuenta saldo y, por eso, el único que exige
// tenerlo. Misma regla que el backend (shared/utils/saldoVacaciones.js).
export const TIPO_PERMISO_CON_SALDO = "Personal";

/** ¿El permiso elegido descuenta saldo y pide más horas de las disponibles? */
export function superaSaldo({ tipoNombre, horas, saldo }) {
  if (tipoNombre !== TIPO_PERMISO_CON_SALDO) return false;
  return horas > (Number.parseFloat(saldo?.horas_disponibles) || 0);
}
