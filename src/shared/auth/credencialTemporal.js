// 01B.4C (D-08, P4-08) — Presentación de la credencial temporal emitida por el
// backend al crear o restablecer una cuenta.
// - Se muestra UNA sola vez, en un modal que no se puede reabrir: para ver otra
//   hay que generar otra (y la anterior deja de valer).
// - No se guarda en el estado de la pantalla, ni en localStorage/sessionStorage,
//   ni en la URL, ni en la consola. El operador la entrega por el canal
//   institucional confidencial.

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapar = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Fecha y hora de fin de vigencia, en la hora local del equipo. */
export function formatearVigencia(expiraEn) {
  const d = new Date(expiraEn);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es-EC", { dateStyle: "long", timeStyle: "short" });
}

/** Credencial de la respuesta del backend, validada en forma; null si no viene. */
export function credencialDeRespuesta(data) {
  const c = data?.credencial_temporal;
  if (!c || typeof c.valor !== "string" || !c.valor) return null;
  return { valor: c.valor, expiraEn: c.expira_en, horas: c.vigencia_horas ?? 72 };
}

/** HTML del modal (todo escapado). */
export function contenidoCredencial({ valor, expiraEn, horas }, { titular = "" } = {}) {
  return `
    <div style="text-align:left">
      ${titular ? `<p style="margin-bottom:8px">Cuenta de <strong>${escapar(titular)}</strong></p>` : ""}
      <p style="margin-bottom:4px">Credencial temporal:</p>
      <p style="font-family:monospace;font-size:1.25rem;letter-spacing:1px;background:#f3f4f6;padding:10px;border-radius:8px;user-select:all;word-break:break-all">${escapar(valor)}</p>
      <p style="margin-top:8px">Vigente ${escapar(horas)} horas: caduca el <strong>${escapar(formatearVigencia(expiraEn))}</strong>.</p>
      <p style="margin-top:8px;font-size:.9rem;color:#4b5563">
        Entréguela personalmente por el canal institucional confidencial. No la envíe por
        canales no autorizados. Esta es la única vez que se muestra: si genera otra, esta deja
        de valer. El titular deberá cambiarla en su primer acceso.
      </p>
    </div>`;
}

/**
 * Muestra la credencial una sola vez (Swal inyectado). El botón «Copiar» usa
 * el portapapeles del navegador; nada se persiste.
 */
export async function mostrarCredencialTemporal(Swal, data, { titulo = "Credencial temporal generada", titular = "" } = {}) {
  const credencial = credencialDeRespuesta(data);
  if (!credencial) return false;
  const resultado = await Swal.fire({
    icon: "success",
    title: titulo,
    html: contenidoCredencial(credencial, { titular }),
    showDenyButton: true,
    denyButtonText: "Copiar",
    confirmButtonText: "He entregado / anotado la credencial",
    confirmButtonColor: "#10b981",
    allowOutsideClick: false,
    allowEscapeKey: false,
    preDeny: async () => {
      try {
        await navigator.clipboard.writeText(credencial.valor);
        Swal.showValidationMessage("Copiada al portapapeles");
      } catch {
        Swal.showValidationMessage("No se pudo copiar; selecciónela y cópiela manualmente");
      }
      return false; // el modal sigue abierto
    },
  });
  return resultado.isConfirmed === true;
}

/** Texto del estado de la credencial (GET /permisos/usuarios-servidor). */
export const TEXTO_ESTADO_CREDENCIAL = Object.freeze({
  ACTIVA: "Activa",
  TEMPORAL_VIGENTE: "Credencial temporal vigente",
  TEMPORAL_CADUCADA: "Credencial temporal caducada",
  PENDIENTE_ENTREGA: "Pendiente de entrega de credencial",
});

export const textoEstadoCredencial = (estado) => TEXTO_ESTADO_CREDENCIAL[estado] ?? "";

// 01B.4C — corrección B-01 (I1, transitoria hasta 01B.5). El backend no crea
// cuentas de servidor redundantes ni emite credenciales inutilizables para una
// persona con cuenta de firmante; responde 409 con un código y el
// procedimiento de recuperación en `message`. Aquí solo se clasifica.
export const CODIGO_VINCULADA = Object.freeze({
  ACTIVA: "CUENTA_FIRMANTE_VINCULADA",
  INACTIVA: "CUENTA_FIRMANTE_INACTIVA_VINCULADA",
  FIRMANTE_INACTIVO: "CUENTA_INACTIVA",
});

/**
 * Aviso para el operador ante un 409 de cuenta vinculada, o null si el error
 * es otro. `ofrecerCredencial`: la recuperación es «Generar credencial
 * temporal» (se emite para su cuenta de firmante); con la cuenta de firmante
 * inactiva no hay acción posible desde esta pantalla.
 */
export function avisoCuentaVinculada(error) {
  const status = error?.response?.status;
  const datos = error?.response?.data ?? {};
  if (status !== 409) return null;
  if (datos.codigo === CODIGO_VINCULADA.ACTIVA) {
    return { icon: "info", title: "Ya tiene cuenta de firmante", text: datos.message ?? "", ofrecerCredencial: true };
  }
  if (datos.codigo === CODIGO_VINCULADA.INACTIVA || datos.codigo === CODIGO_VINCULADA.FIRMANTE_INACTIVO) {
    return { icon: "warning", title: "Cuenta de firmante inactiva", text: datos.message ?? "", ofrecerCredencial: false };
  }
  return null;
}

/** Título del resultado de «Generar credencial temporal» (PATCH /servidores/:id/reset-password). */
export function tituloCredencialServidor(data) {
  if (data?.solo_firmante) return "Credencial temporal generada para su cuenta de firmante";
  if (data?.tambien_firmante) return "Credencial temporal generada (también para su cuenta de firmante)";
  return "Credencial temporal generada";
}

// 01B.4C — B-01.1 (aceptación focalizada de Codex). Confirmación única de
// «Generar credencial temporal», reutilizada por el restablecimiento ordinario
// y por la recuperación iniciada desde un alta vinculada (409). Identifica la
// cuenta afectada y advierte, ANTES de cualquier petición, que la contraseña
// anterior deja de valer y que se cierran sus sesiones. Cancelar no hace nada.
const EFECTOS_RESTABLECIMIENTO =
  "Se generará una credencial temporal vigente 72 horas; la contraseña anterior y cualquier credencial generada antes dejarán de valer, y se cerrarán sus sesiones abiertas.";

/**
 * Opciones del diálogo de confirmación. `cuentaFirmante`: la recuperación
 * viene de un alta rechazada porque la persona ya tiene cuenta de firmante;
 * la cuenta afectada es esa (no se crea cuenta de servidor).
 */
export function confirmacionRestablecimiento(servidor, { cuentaFirmante = false } = {}) {
  const titular = `${servidor?.nombres ?? ""} (${servidor?.cedula ?? ""})`;
  const cuenta = cuentaFirmante
    ? "Cuenta afectada: su cuenta de firmante existente, con la que inicia sesión (no se crea una cuenta de servidor)."
    : "Cuenta afectada: su cuenta de acceso de servidor y, si también tiene cuenta de firmante, esa cuenta.";
  return {
    title: "¿Generar credencial temporal?",
    text: `${titular}. ${cuenta} ${EFECTOS_RESTABLECIMIENTO}`,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText: "Sí, generar",
    cancelButtonText: "Cancelar",
    confirmButtonColor: "#3b82f6",
    cancelButtonColor: "#6b7280",
    focusCancel: true,
  };
}

/** Pide la confirmación y solo entonces llama a `emitir`. Devuelve si se emitió. */
export async function restablecerConConfirmacion(Swal, servidor, { cuentaFirmante = false, emitir }) {
  const r = await Swal.fire(confirmacionRestablecimiento(servidor, { cuentaFirmante }));
  if (r?.isConfirmed !== true) return false;
  await emitir(servidor);
  return true;
}

/**
 * Tras un 409 de alta vinculada: informa del procedimiento y, si procede y el
 * operador lo elige, pasa por la MISMA confirmación de restablecimiento.
 */
export async function ofrecerRecuperacionVinculada(Swal, aviso, servidor, { emitir }) {
  const r = await Swal.fire({
    icon: aviso.icon,
    title: aviso.title,
    text: aviso.text,
    showCancelButton: aviso.ofrecerCredencial,
    confirmButtonText: aviso.ofrecerCredencial ? "Generar credencial temporal" : "Entendido",
    cancelButtonText: "Cerrar",
    confirmButtonColor: "#3b82f6",
    cancelButtonColor: "#6b7280",
  });
  if (!aviso.ofrecerCredencial || r?.isConfirmed !== true) return false;
  return restablecerConConfirmacion(Swal, servidor, { cuentaFirmante: true, emitir });
}
