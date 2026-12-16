// 01B.4A — B-01: en el reporte de vacaciones se distingue el alcance OPERATIVO
// (qué solicitudes se listan: por ejemplo, las de las unidades del jefe) del
// DOCUMENTAL (de qué solicitudes se puede abrir el PDF: las propias, aquellas
// en cuyo flujo se participa y, para ADM, RESP y ASIS, todas). El backend
// marca cada fila con `documento_disponible` y es quien decide; la pantalla
// solo evita ofrecer una descarga que el backend denegaría.
// Lógica pura, sin React, para probarla sin navegador.

/** Estados con PDF que ofrecer en la fila (NEGADO no tiene botón individual). */
const ESTADOS_CON_PDF = ["PENDIENTE_JEFE", "PENDIENTE_GERENTE", "PENDIENTE_UATH", "APROBADO"];

/** Solo un `true` estricto del backend cuenta como acceso documental. */
export function tieneDocumentoDisponible(fila) {
  return fila?.documento_disponible === true;
}

/**
 * Qué ofrecer en la columna PDF de una fila:
 *   "DESCARGAR"  → hay PDF para su estado y acceso documental;
 *   "SIN_ACCESO" → hay PDF para su estado, pero la fila es solo operativa;
 *   "NINGUNA"    → su estado no tiene PDF individual (p. ej. NEGADO).
 */
export function accionDocumentoFila(fila) {
  if (!ESTADOS_CON_PDF.includes(fila?.estado)) return "NINGUNA";
  return tieneDocumentoDisponible(fila) ? "DESCARGAR" : "SIN_ACCESO";
}

export const TEXTO_SIN_ACCESO_DOCUMENTO = "Sin acceso al documento";
export const AYUDA_SIN_ACCESO_DOCUMENTO =
  "Solicitud visible como información operativa de su unidad. El documento solo lo consultan el servidor, quienes participan en su flujo y la UATH.";
export const AYUDA_ZIP_DOCUMENTAL =
  "Descarga en un .zip el PDF de cada solicitud filtrada a cuyo documento tiene acceso (no incluye las visibles solo como información operativa)";
