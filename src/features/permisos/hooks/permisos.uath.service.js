import api from "../../../shared/api/axios";

// Usuarios servidor
export const getUsuariosServidor = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return api.get(`/permisos/usuarios-servidor?${query}`).then((r) => r.data);
};
// 01B.4C: solo el servidor; la respuesta trae la credencial temporal.
export const crearUsuarioServidor = ({ servidor_id }) =>
  api.post("/permisos/usuarios-servidor", { servidor_id }).then((r) => r.data);
export const toggleUsuarioServidor = (id, activo) =>
  api.put(`/permisos/usuarios-servidor/${id}`, { activo }).then((r) => r.data);

// 01B.4C (D-08): «Generar credencial temporal». El backend genera la
// credencial (el operador ya no la elige) y la devuelve una sola vez.
export const resetPasswordServidor = (servidorId) =>
  api.patch(`/servidores/${servidorId}/reset-password`).then((r) => r.data);

// Dar de baja / reactivar un servidor (despedido o se retiró del hospital).
// No puede iniciar sesión ni se le pueden crear nuevas Acciones de Personal.
export const toggleActivoServidor = (servidorId, activo) =>
  api
    .patch(`/servidores/${servidorId}/activo`, { activo })
    .then((r) => r.data);

// Servidor manual (origen='MANUAL'): edición de los datos con los que
// se creó, usados luego al generar una Acción de Personal.
export const getServidorManual = (servidorId) =>
  api.get(`/servidores/manual/${servidorId}`).then((r) => r.data);
export const actualizarServidorManual = (servidorId, data) =>
  api.put(`/servidores/manual/${servidorId}`, data).then((r) => r.data);

// Saldos
export const getSaldos = () => api.get("/permisos/saldos").then((r) => r.data);
export const crearSaldo = (data) =>
  api.post("/permisos/saldos", data).then((r) => r.data);
export const actualizarSaldo = (id, data) =>
  api.put(`/permisos/saldos/${id}`, data).then((r) => r.data);
export const getHistorialMovimientos = (servidorId) =>
  api.get(`/permisos/saldos/${servidorId}/historial`).then((r) => r.data);

// Jefes
export const getJefes = () => api.get("/permisos/jefes").then((r) => r.data);

// 01B.4C: sin contraseña; la respuesta trae la credencial temporal.
export const crearJefeFirmante = ({ cedula, nombre, unidad_organica_id }) =>
  api.post("/permisos/jefes-firmante", { cedula, nombre, unidad_organica_id }).then((r) => r.data);

// Unidades orgánicas manuales (no provienen del distributivo)
export const crearUnidadOrganica = (data) =>
  api.post("/permisos/unidades-organicas", data).then((r) => r.data);
export const toggleActivoUnidad = (unidadId, activo) =>
  api
    .patch(`/permisos/unidades-organicas/${unidadId}/activo`, { activo })
    .then((r) => r.data);
// Salta temporalmente el jefe superior en el flujo de vacaciones de esta
// unidad (jefe inmediato -> UATH directo), sin tocar jefe_superior_id.
export const toggleOmitirJefeSuperior = (unidadId, omitir) =>
  api
    .patch(`/permisos/unidades-organicas/${unidadId}/omitir-jefe-superior`, {
      omitir,
    })
    .then((r) => r.data);
// Define si los permisos/vacaciones aprobados de servidores de esta
// unidad notifican al correo fijo configurado en Notificaciones.
export const toggleNotificarAprobaciones = (unidadId, notificar) =>
  api
    .patch(`/permisos/unidades-organicas/${unidadId}/notificar-aprobaciones`, {
      notificar,
    })
    .then((r) => r.data);
// 01B.4A (Q-D1-1): `cuerpo` = cuerpoTraslado(opción elegida) de
// busquedaTraslado.js, con la unidad de origen vista (concurrencia optimista).
export const asignarServidorAUnidad = (unidadId, cuerpo) =>
  api
    .post(`/permisos/unidades-organicas/${unidadId}/asignar-servidor`, cuerpo)
    .then((r) => r.data);
export const getServidoresDeUnidad = (unidadId) =>
  api
    .get(`/permisos/unidades-organicas/${unidadId}/servidores`)
    .then((r) => r.data);

// Días de vacación anuales que acumula este servidor. diasVacacionAnual=null
// revierte al default del sistema (30).
export const actualizarDiasVacacionServidor = (servidorId, diasVacacionAnual) =>
  api
    .patch(`/permisos/servidores/${servidorId}/dias-vacacion`, {
      dias_vacacion_anual: diasVacacionAnual,
    })
    .then((r) => r.data);

// Correos fijos a los que se notifica (además del servidor) cuando se
// aprueba un permiso por horas o una vacación — configuración global,
// no depende de la unidad orgánica.
export const getConfiguracionNotificaciones = () =>
  api.get("/permisos/configuracion-notificaciones").then((r) => r.data);
export const actualizarConfiguracionNotificaciones = (data) =>
  api.put("/permisos/configuracion-notificaciones", data).then((r) => r.data);

// Posibles duplicados entre unidades manuales y el distributivo oficial
export const getPosiblesDuplicados = () =>
  api.get("/permisos/unidades-posibles-duplicados").then((r) => r.data);
export const descartarDuplicado = (unidadManualId, unidadExcelId) =>
  api
    .post("/permisos/unidades-posibles-duplicados/descartar", {
      unidad_manual_id: unidadManualId,
      unidad_excel_id: unidadExcelId,
    })
    .then((r) => r.data);
