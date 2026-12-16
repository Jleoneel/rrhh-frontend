// 01B.4A (A-05) — Buscador del traslado en Gestión de Jefes.
//
// ADM, RESP, ASIS y equivalentes trasladan servidores entre unidades (A-05,
// ratificada por el PO el 2026-12-16). El buscador ya no usa la lista de
// CUENTAS de servidor (usuarios-servidor, reservada a ADM y RESP por D-02):
// consulta en el servidor una búsqueda específica que devuelve solo
// servidor_id, nombres, cédula y unidad actual.
// - El texto viaja en el cuerpo (POST), no en la URL.
// - Menos de MIN caracteres → sin petición y sin resultados.
// - Espera breve entre teclas; una respuesta que llega después de otra más
//   reciente se descarta (no sustituye a los resultados vigentes).
// - 403 → la función no está disponible para el cargo (capacidad en false);
//   otros errores → estado "error", visible; la capacidad no cambia.
// - Nada se guarda en el almacenamiento del navegador.

export const RUTA_BUSQUEDA_TRASLADO = "/permisos/servidores/busqueda-traslado";
export const MIN_BUSQUEDA_TRASLADO = 5;

/**
 * Opciones del selector a partir de las filas de la búsqueda. Cada opción
 * conserva la unidad actual que se vio (`unidadOrigenId`): el traslado la
 * envía para la concurrencia optimista (Q-D1-1).
 */
export function opcionesTraslado(filas) {
  return filas.map((s) => ({
    value: s.servidor_id,
    unidadOrigenId: s.unidad_actual_id ?? null,
    label: `${s.nombres} — ${s.cedula}${s.unidad_actual_nombre ? ` (actualmente: ${s.unidad_actual_nombre})` : ""}`,
  }));
}

// Q-D1-1 (ratificada por el PO, 2026-12-16) — Concurrencia optimista del
// traslado: el cuerpo lleva la unidad de origen que se vio al elegir al
// servidor. Si otro traslado lo movió entretanto, el backend responde 409
// TRASLADO_DESACTUALIZADO sin efectos: la pantalla descarta la selección y
// pide volver a buscar.
export const CODIGO_TRASLADO_DESACTUALIZADO = "TRASLADO_DESACTUALIZADO";

/** Cuerpo de POST /permisos/unidades-organicas/:id/asignar-servidor. */
export function cuerpoTraslado(opcion) {
  return { servidor_id: opcion?.value ?? null, unidad_origen_id: opcion?.unidadOrigenId ?? null };
}

/** ¿El traslado se rechazó porque la situación vista ya no es la vigente? */
export function esTrasladoDesactualizado(err) {
  return err?.response?.status === 409 && err?.response?.data?.codigo === CODIGO_TRASLADO_DESACTUALIZADO;
}

/**
 * @param {{ api: { post: Function }, alCambiar: (estado: {
 *   estado: "inactivo"|"buscando"|"listo"|"error"|"no-disponible", opciones: any[] }) => void,
 *   retardoMs?: number, programar?: Function, cancelar?: Function }} deps
 */
export function crearBuscadorTraslado({ api, alCambiar, retardoMs = 300, programar = setTimeout, cancelar = clearTimeout }) {
  let secuencia = 0;
  let temporizador = null;
  let disponible = true;
  const emitir = (estado, opciones = []) => alCambiar({ estado, opciones });

  function buscar(texto, unidadDestino = null) {
    if (!disponible) return;
    const q = String(texto ?? "").trim();
    const mia = ++secuencia;
    if (temporizador) cancelar(temporizador);
    temporizador = null;
    if (q.length < MIN_BUSQUEDA_TRASLADO) {
      emitir("inactivo");
      return;
    }
    emitir("buscando");
    temporizador = programar(async () => {
      temporizador = null;
      try {
        const r = await api.post(RUTA_BUSQUEDA_TRASLADO, { q, unidad_destino: unidadDestino });
        if (mia !== secuencia) return; // obsoleta
        emitir("listo", opcionesTraslado(r.data));
      } catch (err) {
        if (mia !== secuencia) return;
        if (err?.response?.status === 403) {
          disponible = false;
          emitir("no-disponible");
          return;
        }
        emitir("error");
      }
    }, retardoMs);
  }

  return {
    buscar,
    disponible: () => disponible,
    /** Al cerrar el modal o cambiar de unidad: invalida lo pendiente. */
    reiniciar() {
      secuencia++;
      if (temporizador) cancelar(temporizador);
      temporizador = null;
      emitir("inactivo");
    },
  };
}
