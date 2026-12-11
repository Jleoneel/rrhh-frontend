import api from "../../../shared/api/axios";

const qs = (params = {}) =>
  new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined),
  ).toString();

export const getMarcaciones = (params) =>
  api.get(`/biometricos/marcaciones?${qs(params)}`).then((r) => r.data);

export const getDispositivos = () =>
  api.get("/biometricos/dispositivos").then((r) => r.data);

export const actualizarDispositivo = (id, data) =>
  api.put(`/biometricos/dispositivos/${id}`, data).then((r) => r.data);

export const getUsuariosDispositivo = (params) =>
  api.get(`/biometricos/usuarios?${qs(params)}`).then((r) => r.data);

export const mapearUsuario = (id, servidorId) =>
  api.put(`/biometricos/usuarios/${id}`, { servidor_id: servidorId }).then((r) => r.data);

export const buscarServidores = (q) =>
  api.get(`/biometricos/servidores?${qs({ q })}`).then((r) => r.data);

export const getAsistencia = (params) =>
  api.get(`/biometricos/asistencia?${qs(params)}`).then((r) => r.data);

export const getPanel = (params) =>
  api.get(`/biometricos/panel?${qs(params)}`).then((r) => r.data);

export const getHorario = () => api.get("/biometricos/horario").then((r) => r.data);

export const guardarHorario = (data) =>
  api.put("/biometricos/horario", data).then((r) => r.data);

export const exportarAsistencia = (params) =>
  api.get(`/biometricos/asistencia/exportar?${qs(params)}`).then((r) => r.data);

export const exportarMarcaciones = (params) =>
  api.get(`/biometricos/marcaciones/exportar?${qs(params)}`).then((r) => r.data);

export const getComandos = () => api.get("/biometricos/comandos").then((r) => r.data);
