// 01B.4A (D-06; §2.1 de la matriz, P4-02) — Visibilidad de opciones del menú
// coherente con el alcance que aplica el backend. Solo oculta o muestra: la
// autorización real la decide siempre el servidor (el menú no es un control).

/**
 * Cronograma de Vacaciones: lectura global para ADM, RESP, ASIS (y
 * equivalentes) y Gerente; un jefe, sus unidades. Sin jefatura ni esos
 * cargos, el backend no devuelve nada y la opción no se muestra.
 */
export function verCronogramaVacaciones({ esAdmin, esJefe, esGerente, esAsistenteUATH, esResponsableUATH } = {}) {
  return [esAdmin, esJefe, esGerente, esAsistenteUATH, esResponsableUATH].some((v) => v === true);
}
