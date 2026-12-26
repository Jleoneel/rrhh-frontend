// Utilidades compartidas por las pantallas de Biométricos.

// Fecha local YYYY-MM-DD (sin pasar por UTC, que en Ecuador corre el día).
export const fechaLocal = (d = new Date()) => d.toLocaleDateString("en-CA");

export const haceDias = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return fechaLocal(d);
};

// Rangos rápidos para los filtros de fecha.
export function rangoPreset(preset) {
  const hoy = new Date();
  switch (preset) {
    case "hoy":
      return { desde: fechaLocal(hoy), hasta: fechaLocal(hoy) };
    case "ayer":
      return { desde: haceDias(1), hasta: haceDias(1) };
    case "semana": {
      const lunes = new Date(hoy);
      lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
      return { desde: fechaLocal(lunes), hasta: fechaLocal(hoy) };
    }
    case "mes":
      return {
        desde: fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
        hasta: fechaLocal(hoy),
      };
    case "30dias":
      return { desde: haceDias(29), hasta: fechaLocal(hoy) };
    default:
      return null;
  }
}

export const PRESETS = [
  { id: "hoy", label: "Hoy" },
  { id: "ayer", label: "Ayer" },
  { id: "semana", label: "Esta semana" },
  { id: "mes", label: "Este mes" },
  { id: "30dias", label: "Últimos 30 días" },
];

// "2026-11-18" o "2026-11-18T15:22:19" (hora local del equipo, sin zona)
// → texto, sin conversión de huso horario.
export const formatearFecha = (ymd, opciones) => {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(
    "es-ES",
    opciones || { weekday: "short", day: "2-digit", month: "short", year: "numeric" },
  );
};

// 493 → "8h 13m"
export const minutosATexto = (min) => {
  if (min === null || min === undefined) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
};

// El equipo consulta al servidor cada ~10 s; si no se sabe de él en este
// lapso se considera desconectado.
const MINUTOS_EN_LINEA = 2;
export const enLinea = (d) =>
  !!d.ultima_conexion &&
  Date.now() - new Date(d.ultima_conexion).getTime() < MINUTOS_EN_LINEA * 60000;

export const DIAS_SEMANA = [
  { iso: 1, corto: "L", largo: "Lunes" },
  { iso: 2, corto: "M", largo: "Martes" },
  { iso: 3, corto: "X", largo: "Miércoles" },
  { iso: 4, corto: "J", largo: "Jueves" },
  { iso: 5, corto: "V", largo: "Viernes" },
  { iso: 6, corto: "S", largo: "Sábado" },
  { iso: 7, corto: "D", largo: "Domingo" },
];

// Tipos de vacacion_solicitud → texto.
const TEXTO_VACACION = {
  VACACION_PROGRAMADA: "Vacaciones",
  PERMISO_CON_CARGO: "Permiso con cargo a vacaciones",
};
export const textoVacacion = (tipo) => TEXTO_VACACION[tipo] || tipo;

// Permisos del día como texto: "08:00–10:00 Personal; 14:00–16:30 Enfermedad (pendiente)".
export const textoPermisos = (permisos) =>
  (permisos || [])
    .map((p) => `${p.inicio}–${p.fin} ${p.tipo}${p.estado !== "APROBADO" ? " (pendiente)" : ""}`)
    .join("; ");

// Etiquetas del día de asistencia (completitud + atraso / salida
// anticipada + permisos / vacaciones + alertas). Las usan la tabla y el
// Excel, para que ambos digan exactamente lo mismo. "puntual" sigue el
// mismo criterio que FILTRO_ESTADO.puntual del backend. Solo los permisos
// y vacaciones APROBADOS justifican; los pendientes solo se informan.
// Clasificación de cada marcación del día (la calcula el backend).
export const TIPO_MARCACION = {
  ENTRADA: { texto: "Entrada", cls: "bg-green-50 text-green-700 border-green-200" },
  SALIDA_ALMUERZO: { texto: "Salida a almuerzo", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  REGRESO_ALMUERZO: { texto: "Regreso de almuerzo", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  SALIDA: { texto: "Salida", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  OTRA: { texto: "Otra marcación", cls: "bg-gray-50 text-gray-600 border-gray-200" },
  DUPLICADA: { texto: "Repetida", cls: "bg-gray-50 text-gray-400 border-dashed border-gray-300" },
};

// "08:00 Entrada; 13:30 Salida a almuerzo; ..." (para Excel).
export const textoMarcacionesDia = (marcaciones) =>
  (marcaciones || [])
    .map((m) => `${m.hora.slice(0, 5)} ${TIPO_MARCACION[m.tipo]?.texto || m.tipo}`)
    .join("; ");

export function etiquetasDia(r) {
  const out = [];
  const puntual =
    r.laborable && r.entrada && !r.atraso_min && !r.salida_anticipada_min &&
    ["COMPLETA", "EN_JORNADA"].includes(r.estado);
  if (puntual) out.push({ tipo: "puntual", texto: "Puntual" });
  if (r.estado === "NO_LABORABLE") out.push({ tipo: "neutro", texto: "No laborable" });
  if (r.estado === "VACACIONES")
    out.push({ tipo: "justificado", texto: textoVacacion(r.vacacion_tipo) });
  if (r.marco_en_vacaciones) out.push({ tipo: "alerta", texto: "Marcó estando de vacaciones" });
  if (r.estado === "PERMISO_JORNADA")
    out.push({ tipo: "justificado", texto: "Permiso de jornada completa" });
  if (r.estado === "SIN_ENTRADA") out.push({ tipo: "incompleta", texto: "Sin entrada" });
  if (r.estado === "SIN_SALIDA") out.push({ tipo: "incompleta", texto: "Sin salida" });
  if (r.estado === "SIN_SALIDA" && r.salida_no_marcada_tras_almuerzo)
    out.push({ tipo: "info", texto: "Última marcación: regreso de almuerzo" });
  if (r.estado === "EN_JORNADA") out.push({ tipo: "info", texto: "En jornada" });
  if (r.atraso_min > 0) out.push({ tipo: "atraso", texto: `Atraso ${minutosATexto(r.atraso_min)}` });
  if (r.salida_anticipada_min > 0)
    out.push({ tipo: "anticipada", texto: `Salida anticipada ${minutosATexto(r.salida_anticipada_min)}` });
  if (r.estado !== "PERMISO_JORNADA")
    for (const p of r.permisos || []) {
      out.push(
        p.estado === "APROBADO"
          ? { tipo: "permiso", texto: `Permiso ${p.inicio}–${p.fin} (${p.tipo})` }
          : { tipo: "pendiente", texto: `Permiso pendiente ${p.inicio}–${p.fin} (${p.tipo})` },
      );
    }
  if (r.vacacion_pendiente_tipo)
    out.push({ tipo: "pendiente", texto: `${textoVacacion(r.vacacion_pendiente_tipo)} pendiente de aprobación` });
  if (r.permiso_no_utilizado) out.push({ tipo: "alerta", texto: "Permiso no utilizado" });
  if (r.almuerzo_excedido_min > 0)
    out.push({ tipo: "alerta", texto: `Almuerzo excedido ${minutosATexto(r.almuerzo_excedido_min)}` });
  return out;
}

// 493 → "8:13" (para Excel, donde "8h 13m" se lee peor en columnas).
export const minutosAHHMM = (min) =>
  min === null || min === undefined
    ? ""
    : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
