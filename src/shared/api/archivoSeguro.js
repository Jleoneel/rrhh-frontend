// Reglas puras de archivos.js (sin navegador, para probarlas).

// Un archivo abierto desde blob: corre con el origen del sistema: solo se
// muestran tipos que no pueden ejecutar código; el resto se descarga.
const VISIBLES = new Set(["application/pdf", "image/jpeg", "image/png"]);
export const esVisible = (tipo) => VISIBLES.has((tipo ?? "").split(";")[0].trim().toLowerCase());

/** Mensaje del servidor; con responseType "blob" el JSON de error llega como Blob. */
export async function mensajeDeError(error) {
  try {
    const { message } = JSON.parse(await error.response.data.text());
    if (message) return message;
  } catch {
    // sin respuesta o respuesta sin JSON
  }
  return "Intente nuevamente en unos momentos.";
}
