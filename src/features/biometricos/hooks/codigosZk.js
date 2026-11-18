// Códigos del protocolo ZKTeco (no son reglas del hospital): cómo verificó
// la persona y el "punch state" que manda el equipo. 255 = el equipo no
// define entrada/salida — en ese caso se infiere por orden en el resumen
// diario.
const VERIFICACION = {
  0: "Contraseña",
  1: "Huella",
  2: "Tarjeta",
  15: "Rostro",
  25: "Palma",
};

const ESTADO = {
  0: "Entrada",
  1: "Salida",
  2: "Salida a descanso",
  3: "Regreso de descanso",
  4: "Entrada horas extra",
  5: "Salida horas extra",
};

export const textoVerificacion = (v) =>
  v === null || v === undefined ? "—" : VERIFICACION[v] || `Otro (${v})`;

export const textoEstado = (e) =>
  e === null || e === undefined || e === 255 ? null : ESTADO[e] || `Estado ${e}`;
