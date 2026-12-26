// N-18 — Rol de la persona según el identificador de su cargo (el mismo del
// backend, shared/constants/cargos.js), no según el nombre, que puede cambiar.
// Solo decide qué se muestra: la autorización la aplica siempre el servidor.
export const CARGO_IDS = {
  ASISTENTE_UATH: "78de3b9c-a2f4-41ed-9823-bb72ee56d1f4",
  AUXILIAR_UATH: "5a7d49dd-926e-4eaa-8127-b05e9dae7e53",
  ANALISTA_TALENTO_HUMANO: "ae067d84-f43e-4c73-bab4-985f963331fa",
  RESPONSABLE_UATH: "718d8402-0f5e-4b58-af36-08564d8e496a",
};

// El Administrador se reconoce por user.es_admin, que calcula el backend.
// Los tres cargos de asistencia de la UATH son equivalentes entre sí.
const ASISTENTES = [CARGO_IDS.ASISTENTE_UATH, CARGO_IDS.AUXILIAR_UATH, CARGO_IDS.ANALISTA_TALENTO_HUMANO];

export const esAsistenteUath = (user) => ASISTENTES.includes(user?.cargo_id);
export const esResponsableUath = (user) => user?.cargo_id === CARGO_IDS.RESPONSABLE_UATH;
export const esGerente = (user) => user?.es_gerente === true;
export const esJefeArea = (user) => user?.es_jefe_area === true;

export const cargoPuedeActuarComo = (cargoActualId, cargoRequeridoId) =>
  cargoActualId === cargoRequeridoId ||
  (ASISTENTES.includes(cargoActualId) && ASISTENTES.includes(cargoRequeridoId));

// Cargos que se pueden asignar en Usuarios UATH: [clave del backend, etiqueta].
export const CARGOS_ASIGNABLES = [
  ["ASISTENTE DE LA UATH", "Asistente de la UATH"],
  ["TRABAJADORA SOCIAL INSTITUCIONAL", "Trabajadora Social Institucional"],
  ["ANALISTA DE TALENTO HUMANO", "Analista de Talento Humano"],
  ["RESPONSABLE DE LA UATH", "Responsable de la UATH"],
  ["JEFE DE AREA", "Jefe de Área"],
  ["GERENTE HOSPITALARIO ENCARGADO", "Gerente Hospitalario"],
  ["ADMINISTRADOR DEL SISTEMA", "Administrador del Sistema"],
];
