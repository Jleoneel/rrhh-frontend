import { Fragment, useEffect, useState, useCallback } from "react";
import {
  CalendarCheck,
  Building2,
  Filter,
  Search,
  RefreshCw,
  Loader2,
  Users,
  CheckCircle,
  AlarmClock,
  AlertTriangle,
  User,
  LogIn,
  LogOut,
  Download,
  ChevronRight,
  Utensils,
} from "lucide-react";
import Swal from "sweetalert2";
import api from "../../../shared/api/axios";
import StatCard from "../../../shared/components/ui/StatCard";
import PageNumbers from "../../../shared/components/ui/PageNumbers";
import BiometricosHeader from "../components/BiometricosHeader";
import FiltroPeriodo from "../components/FiltroPeriodo";
import { getAsistencia, getHorario, exportarAsistencia } from "../hooks/biometricos.service";
import { hojaReporte, hojaCriterios, descargarLibro, COLOR_TIPO } from "../hooks/exportarExcel";
import {
  rangoPreset,
  formatearFecha,
  textoPermisos,
  textoVacacion,
  minutosATexto,
  minutosAHHMM,
  etiquetasDia,
  DIAS_SEMANA,
  TIPO_MARCACION,
  textoMarcacionesDia,
} from "../hooks/biometricos.utils";

const ESTADOS_FILTRO = [
  { value: "", label: "Todos los estados" },
  { value: "puntual", label: "Puntual" },
  { value: "atraso", label: "Con atraso" },
  { value: "salida_anticipada", label: "Salida anticipada" },
  { value: "incompleta", label: "Incompleta (sin entrada/salida)" },
  { value: "con_permiso", label: "Con permiso o vacaciones" },
  { value: "justificado", label: "Justificado (vacaciones / permiso de jornada)" },
  { value: "marco_en_vacaciones", label: "Marcó estando de vacaciones" },
  { value: "no_laborable", label: "Día no laborable" },
];

const Badge = ({ cls, children }) => (
  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}>
    {children}
  </span>
);

const BADGE_CLS = {
  puntual: "bg-green-50 text-green-700 border-green-200",
  atraso: "bg-amber-50 text-amber-800 border-amber-200",
  anticipada: "bg-orange-50 text-orange-700 border-orange-200",
  incompleta: "bg-red-50 text-red-700 border-red-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  neutro: "bg-gray-100 text-gray-600 border-gray-200",
  justificado: "bg-indigo-50 text-indigo-700 border-indigo-200",
  permiso: "bg-sky-50 text-sky-700 border-sky-200",
  pendiente: "bg-gray-50 text-gray-500 border-dashed border-gray-300",
  alerta: "bg-purple-50 text-purple-700 border-purple-200",
};

function EstadoDia({ r }) {
  return (
    <div className="flex flex-wrap gap-1">
      {etiquetasDia(r).map((e) => (
        <Badge key={e.texto} cls={BADGE_CLS[e.tipo]}>
          {e.tipo === "puntual" && <CheckCircle size={11} />} {e.texto}
        </Badge>
      ))}
    </div>
  );
}

// Asistencia por servidor y día (solo el régimen del horario temporal,
// LOSEP): entrada, salida y estado calculados contra el horario temporal.
export default function AsistenciaDiaria() {
  const [periodo, setPeriodo] = useState(rangoPreset("hoy"));
  const [unidadId, setUnidadId] = useState("");
  const [estado, setEstado] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [horario, setHorario] = useState(null);
  const [unidades, setUnidades] = useState([]);
  const [resp, setResp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [abierta, setAbierta] = useState(null);

  useEffect(() => {
    getHorario().then(setHorario).catch(() => setHorario(null));
    api.get("/catalogos/unidades-organicas").then((r) => setUnidades(r.data)).catch(() => {});
  }, []);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setResp(
        await getAsistencia({
          ...periodo,
          unidad_organica_id: unidadId,
          estado,
          search,
          page,
          limit: 20,
        }),
      );
    } catch (e) {
      setError(e.response?.data?.message || "No se pudo cargar la asistencia");
      setResp(null);
    } finally {
      setLoading(false);
    }
  }, [periodo, unidadId, estado, search, page]);

  useEffect(() => {
    const t = setTimeout(cargar, 300);
    return () => clearTimeout(t);
  }, [cargar]);

  const [exportando, setExportando] = useState(false);

  // Excel de 3 hojas: detalle por persona-día (lo filtrado), resumen por
  // servidor del período y los criterios con que se calculó — para que el
  // archivo se entienda solo, fuera del sistema.
  const exportar = async () => {
    setExportando(true);
    try {
      const filtros = { ...periodo, unidad_organica_id: unidadId, estado, search };
      const { data: filas, resumen_servidores: resumenServ } = await exportarAsistencia(filtros);
      if (!filas.length) {
        Swal.fire({ toast: true, icon: "warning", text: "No hay datos para exportar", timer: 2000,
          showConfirmButton: false, position: "top-end" });
        return;
      }
      const nombreUnidad = unidades.find((u) => u.id === unidadId)?.nombre;
      const nombreEstado = ESTADOS_FILTRO.find((o) => o.value === estado)?.label;
      const filtroTxt = [
        `Del ${periodo.desde} al ${periodo.hasta}`,
        nombreUnidad,
        estado ? nombreEstado : null,
        search ? `Búsqueda: "${search}"` : null,
      ].filter(Boolean).join(" · ");

      const etiquetas = filas.map(etiquetasDia);
      const detalle = hojaReporte({
        subtitulo: `ASISTENCIA DIARIA (BIOMÉTRICOS) — ${filtroTxt}`,
        columnas: [
          { titulo: "Fecha", ancho: 12 },
          { titulo: "Día", ancho: 11 },
          { titulo: "Cédula", ancho: 13 },
          { titulo: "Servidor", ancho: 34, texto: true },
          { titulo: "Unidad", ancho: 32, texto: true },
          { titulo: "Entrada", ancho: 9 },
          { titulo: "Salida", ancho: 9 },
          { titulo: "Salida a almuerzo", ancho: 10 },
          { titulo: "Regreso de almuerzo", ancho: 10 },
          { titulo: "Almuerzo (h:mm)", ancho: 10 },
          { titulo: "Entrada esperada", ancho: 10 },
          { titulo: "Salida esperada", ancho: 10 },
          { titulo: "Horas trabajadas (h:mm)", ancho: 13 },
          { titulo: "Atraso (h:mm)", ancho: 10 },
          { titulo: "Salida anticipada (h:mm)", ancho: 12 },
          { titulo: "Permisos / vacaciones", ancho: 34, texto: true },
          { titulo: "Horas de permiso (h:mm)", ancho: 12 },
          { titulo: "Estado", ancho: 40, texto: true },
          { titulo: "Marcaciones", ancho: 11 },
          { titulo: "Dispositivo(s)", ancho: 24, texto: true },
          { titulo: "Detalle de marcaciones", ancho: 60, texto: true },
        ],
        filas: filas.map((f, i) => [
          f.fecha,
          (() => {
            const dia = formatearFecha(f.fecha, { weekday: "long" });
            return dia.charAt(0).toUpperCase() + dia.slice(1);
          })(),
          f.cedula,
          f.nombres,
          f.unidad_organica || "",
          f.entrada || "",
          f.salida || "",
          f.almuerzo_salida || "",
          f.almuerzo_regreso || "",
          minutosAHHMM(f.almuerzo_minutos),
          f.laborable ? f.entrada_esperada : "",
          f.laborable ? f.salida_esperada : "",
          minutosAHHMM(f.minutos_trabajados),
          f.atraso_min ? minutosAHHMM(f.atraso_min) : "",
          f.salida_anticipada_min ? minutosAHHMM(f.salida_anticipada_min) : "",
          [
            f.vacacion_tipo ? textoVacacion(f.vacacion_tipo) : null,
            f.vacacion_pendiente_tipo ? `${textoVacacion(f.vacacion_pendiente_tipo)} (pendiente)` : null,
            textoPermisos(f.permisos) || null,
          ].filter(Boolean).join("; "),
          f.minutos_permiso ? minutosAHHMM(f.minutos_permiso) : "",
          etiquetas[i].map((e) => e.texto).join("; "),
          f.marcaciones,
          f.dispositivos,
          textoMarcacionesDia(f.marcaciones_dia),
        ]),
        estiloCelda: (i, c) => {
          if (c === 17) return { ...COLOR_TIPO[etiquetas[i][0]?.tipo], bold: true };
          if (c === 9 && filas[i].almuerzo_excedido_min > 0) return { texto: COLOR_TIPO.alerta.texto, bold: true };
          if (c === 13 && filas[i].atraso_min > 0) return { texto: COLOR_TIPO.atraso.texto, bold: true };
          if (c === 14 && filas[i].salida_anticipada_min > 0) return { texto: COLOR_TIPO.anticipada.texto, bold: true };
          if (c === 15 && (filas[i].permisos || filas[i].vacacion_tipo)) return { texto: COLOR_TIPO.permiso.texto };
          return undefined;
        },
      });

      const resumen = hojaReporte({
        subtitulo: `RESUMEN POR SERVIDOR — Del ${periodo.desde} al ${periodo.hasta}${nombreUnidad ? ` · ${nombreUnidad}` : ""}`,
        columnas: [
          { titulo: "Cédula", ancho: 13 },
          { titulo: "Servidor", ancho: 34, texto: true },
          { titulo: "Unidad", ancho: 32, texto: true },
          { titulo: "Días laborables con marcación", ancho: 13 },
          { titulo: "Días puntuales", ancho: 10 },
          { titulo: "Días con atraso", ancho: 10 },
          { titulo: "Tiempo de atraso (h:mm)", ancho: 10 },
          { titulo: "Días con salida anticipada", ancho: 12 },
          { titulo: "Tiempo de salida anticipada (h:mm)", ancho: 12 },
          { titulo: "Días incompletos", ancho: 11 },
          { titulo: "Días justificados con marcación (vacaciones / permiso de jornada)", ancho: 15 },
          { titulo: "Días no laborables con marcación", ancho: 13 },
          { titulo: "Horas de permiso (h:mm)", ancho: 12 },
          { titulo: "Permisos no utilizados", ancho: 11 },
          { titulo: "Días que marcó estando de vacaciones", ancho: 13 },
          { titulo: "Horas trabajadas (h:mm)", ancho: 13 },
        ],
        filas: resumenServ.map((r) => [
          r.cedula, r.nombres, r.unidad_organica || "",
          r.dias_laborables, r.dias_puntuales, r.dias_atraso, minutosAHHMM(r.minutos_atraso),
          r.dias_salida_anticipada, minutosAHHMM(r.minutos_salida_anticipada), r.dias_incompletos,
          r.dias_justificados, r.dias_no_laborables, minutosAHHMM(r.minutos_permiso),
          r.permisos_no_utilizados, r.dias_marco_en_vacaciones, minutosAHHMM(r.minutos_trabajados),
        ]),
        estiloCelda: (i, c) => {
          if ((c === 5 || c === 6) && resumenServ[i].dias_atraso > 0)
            return { texto: COLOR_TIPO.atraso.texto, bold: true };
          if (c === 14 && resumenServ[i].dias_marco_en_vacaciones > 0)
            return { texto: COLOR_TIPO.alerta.texto, bold: true };
          return undefined;
        },
      });

      const dias = horario?.dias_laborables
        ?.map((d) => DIAS_SEMANA.find((x) => x.iso === d)?.largo).join(", ");
      const criterios = hojaCriterios("CRITERIOS DEL REPORTE", [
        ["Período", `Del ${periodo.desde} al ${periodo.hasta}`],
        ["Filtros aplicados", filtroTxt],
        ["Horario temporal", horario ? `${horario.hora_entrada} a ${horario.hora_salida} (${dias})` : ""],
        ["Tolerancia de entrada", horario ? `${horario.tolerancia_min} min; pasada la tolerancia, el atraso se cuenta desde ${horario.hora_entrada}` : ""],
        ["Régimen incluido", horario?.regimen_laboral || ""],
        ["Entrada / salida", "Primera y última marcación del día (salvo el caso de almuerzo indicado abajo)"],
        ["Almuerzo", horario ? `No es obligatorio marcarlo. Dos marcaciones seguidas entre la entrada y la salida, entre las ${horario.almuerzo_desde} y las ${horario.almuerzo_hasta} y separadas como máximo ${horario.almuerzo_max_min} min, son salida y regreso de almuerzo (si hay varias, cuenta la primera pareja)` : ""],
        ["Almuerzo descontado", horario ? `Lo marcado, mínimo ${horario.almuerzo_min} min; si no lo marcó, ${horario.almuerzo_min} min (proporcional si la jornada cubre solo parte de la franja)` : ""],
        ["Almuerzo excedido", horario ? `Lo marcado por encima de ${horario.almuerzo_min} min; solo informativo, no es atraso` : ""],
        ["Regreso de almuerzo como última marcación", "Si la última marcación del día es el regreso de almuerzo y es antes de la salida esperada, no se toma como salida: el día queda Sin salida (olvidó marcar al irse), no como salida anticipada"],
        ["Jornada en curso", horario ? `El día de hoy, antes de las ${horario.hora_salida}, solo se registra la entrada (estado En jornada); la salida se calcula pasada esa hora` : ""],
        ["Una sola marcación", "Antes de la mitad de la jornada cuenta como entrada (Sin salida); desde la mitad, como salida (Sin entrada)"],
        ["Marcaciones repetidas", horario ? `Separadas por menos de ${horario.margen_duplicado_min} min cuentan como una` : ""],
        ["Permisos por horas", "Solo los APROBADOS justifican; los pendientes se informan. Un permiso al inicio de la jornada corre la entrada esperada a su fin (con la misma tolerancia); uno al final adelanta la salida esperada a su inicio; los de mitad de jornada se descuentan de las horas trabajadas"],
        ["Vacaciones / permiso con cargo", "Solo los APROBADOS: el día queda justificado y no cuenta para puntualidad, atrasos ni incompletos"],
        ["Permiso no utilizado", "Tenía permiso al inicio (o final) de la jornada pero marcó a la hora normal"],
        ["Marcó estando de vacaciones", "Día hábil con vacaciones o permiso con cargo APROBADO en el que hubo marcación: revisar si las tomó realmente (no se descuenta nada automáticamente)"],
        ["No incluye", "Días sin ninguna marcación (ausencias, o vacaciones y permisos sin marcación); IDs de biométrico sin mapear"],
        ["Generado", new Date().toLocaleString("es-ES")],
      ]);

      descargarLibro(`asistencia_biometricos_${periodo.desde}_a_${periodo.hasta}.xlsx`, [
        { nombre: "Asistencia", ws: detalle },
        { nombre: "Resumen por servidor", ws: resumen },
        { nombre: "Criterios", ws: criterios },
      ]);
    } catch (e) {
      Swal.fire("Error", e.response?.data?.message || "No se pudo exportar", "error");
    } finally {
      setExportando(false);
    }
  };

  const filtrar = (setter) => (valor) => {
    setter(valor);
    setPage(1);
  };
  const r = resp?.resumen;
  const data = resp?.data || [];
  const selectCls =
    "w-full md:w-[220px] border-2 border-gray-200 rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-sm";

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <BiometricosHeader
          icon={CalendarCheck}
          titulo="Asistencia diaria"
          subtitulo="Entrada y salida por servidor y día, según el horario temporal"
          horario={horario}
        >
          <button
            onClick={exportar}
            disabled={exportando}
            className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all shadow-md text-sm font-medium disabled:opacity-60"
          >
            {exportando ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            Exportar Excel
          </button>
          <button
            onClick={cargar}
            className="p-3 bg-white hover:bg-gray-50 rounded-xl transition-all shadow-md hover:shadow-lg"
            title="Actualizar"
          >
            <RefreshCw size={18} className="text-gray-500" />
          </button>
        </BiometricosHeader>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
          <StatCard label="Registros (persona-día)" value={r?.registros ?? "—"} icon={Users} color="blue"
            onClick={() => filtrar(setEstado)("")} />
          <StatCard label="Puntuales" value={r?.puntuales ?? "—"} icon={CheckCircle} color="green"
            onClick={() => filtrar(setEstado)("puntual")} />
          <StatCard label="Con atraso" value={r?.atrasos ?? "—"} icon={AlarmClock} color="amber"
            trend={r?.minutos_atraso ? `${minutosATexto(r.minutos_atraso)} acumulados` : undefined}
            onClick={() => filtrar(setEstado)("atraso")} />
          <StatCard label="Incompletas" value={r?.incompletas ?? "—"} icon={AlertTriangle} color="red"
            onClick={() => filtrar(setEstado)("incompleta")} />
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-5 mb-6 space-y-4">
          <FiltroPeriodo desde={periodo.desde} hasta={periodo.hasta} onChange={filtrar(setPeriodo)} />
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <select value={unidadId} onChange={(e) => filtrar(setUnidadId)(e.target.value)} className={selectCls}>
                <option value="">Todas las unidades</option>
                {unidades.map((u) => (
                  <option key={u.id} value={u.id}>{u.nombre}</option>
                ))}
              </select>
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <select value={estado} onChange={(e) => filtrar(setEstado)(e.target.value)} className={selectCls}>
                {ESTADOS_FILTRO.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => filtrar(setSearch)(e.target.value)}
                placeholder="Buscar por nombre o cédula..."
                className="w-full border-2 border-gray-200 rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-linear-to-r from-gray-50 to-white">
            <span className="font-semibold text-gray-900">{resp?.total ?? 0} registro(s)</span>
            <p className="text-xs text-gray-500 mt-0.5">
              Entrada = primera marcación del día, salida = última. Los permisos y vacaciones aprobados ajustan la
              entrada/salida esperada. El almuerzo se detecta por dos marcaciones seguidas
              {horario ? ` entre ${horario.almuerzo_desde} y ${horario.almuerzo_hasta}` : ""}; las horas trabajadas
              lo descuentan junto con los permisos de mitad de jornada. Toca una fila para ver todas sus marcaciones.
            </p>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="h-12 w-12 text-blue-600 animate-spin mb-4" />
              <p className="text-gray-500 font-medium">Calculando asistencia...</p>
            </div>
          ) : error ? (
            <div className="p-16 text-center text-red-600">{error}</div>
          ) : data.length === 0 ? (
            <div className="p-20 text-center">
              <div className="inline-flex p-6 bg-gray-100 rounded-2xl mb-4">
                <CalendarCheck className="h-12 w-12 text-gray-400" />
              </div>
              <p className="text-gray-500 font-medium text-lg">Sin registros de asistencia en este período</p>
              <p className="text-sm text-gray-400 mt-1">
                Solo aparecen servidores del régimen del horario temporal con su ID de biométrico mapeado
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
                    {["Fecha", "Servidor", "Unidad", "Entrada", "Salida", "Almuerzo", "Horas", "Estado"].map((h) => (
                      <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.map((f) => {
                    const clave = `${f.fecha}-${f.servidor_id}`;
                    const expandida = abierta === clave;
                    return (
                    <Fragment key={clave}>
                    <tr onClick={() => setAbierta(expandida ? null : clave)}
                      className={`cursor-pointer transition-colors ${expandida ? "bg-blue-50/60" : "hover:bg-blue-50/40"}`}>
                      <td className="px-5 py-4 text-sm text-gray-600 font-medium whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <ChevronRight size={14} className={`text-gray-400 transition-transform ${expandida ? "rotate-90" : ""}`} />
                          {formatearFecha(f.fecha)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                            <User size={14} className="text-blue-600" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 text-sm">{f.nombres}</p>
                            <p className="text-xs text-gray-500 font-mono">{f.cedula}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-600 max-w-[200px]">{f.unidad_organica || "—"}</td>
                      <td className="px-5 py-4">
                        {f.entrada ? (
                          <span className={`inline-flex items-center gap-1.5 text-sm font-mono px-2 py-1 rounded-lg ${
                            f.atraso_min > 0 ? "bg-amber-50 text-amber-800" : "bg-green-50 text-green-700"
                          }`}>
                            <LogIn size={12} /> {f.entrada}
                          </span>
                        ) : (
                          <span className="text-sm text-gray-400">—</span>
                        )}
                        {f.laborable && horario && f.entrada_esperada !== horario.hora_entrada && (
                          <p className="text-[11px] text-sky-700 mt-1">esperada {f.entrada_esperada} (permiso)</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {f.salida ? (
                          <span className={`inline-flex items-center gap-1.5 text-sm font-mono px-2 py-1 rounded-lg ${
                            f.salida_anticipada_min > 0 ? "bg-orange-50 text-orange-700" : "bg-slate-100 text-slate-700"
                          }`}>
                            <LogOut size={12} /> {f.salida}
                          </span>
                        ) : (
                          <span className="text-sm text-gray-400">—</span>
                        )}
                        {f.laborable && horario && f.salida_esperada !== horario.hora_salida && (
                          <p className="text-[11px] text-sky-700 mt-1">esperada {f.salida_esperada} (permiso)</p>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        {f.almuerzo_salida ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 text-sm font-mono px-2 py-1 rounded-lg bg-amber-50 text-amber-800">
                              <Utensils size={12} /> {f.almuerzo_salida}–{f.almuerzo_regreso}
                            </span>
                            <p className={`text-[11px] mt-1 ${f.almuerzo_excedido_min > 0 ? "text-purple-700 font-medium" : "text-gray-400"}`}>
                              {minutosATexto(f.almuerzo_minutos)}
                              {f.almuerzo_excedido_min > 0 ? ` (+${minutosATexto(f.almuerzo_excedido_min)})` : ""}
                            </p>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400">No marcado</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-800 font-semibold whitespace-nowrap">
                        {minutosATexto(f.minutos_trabajados)}
                        {f.minutos_despues_salida > 0 && (
                          <p className="text-[11px] font-normal text-gray-400">
                            +{minutosATexto(f.minutos_despues_salida)} después de la salida
                          </p>
                        )}
                        {f.minutos_permiso > 0 && (
                          <p className="text-[11px] font-normal text-sky-700">
                            {minutosATexto(f.minutos_permiso)} de permiso
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4"><EstadoDia r={f} /></td>
                    </tr>
                    {expandida && (
                      <tr className="bg-blue-50/30">
                        <td colSpan={8} className="px-5 py-3">
                          <p className="text-xs font-semibold text-gray-600 mb-2">
                            {f.marcaciones} marcación(es) del día
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(f.marcaciones_dia || []).map((m, i) => (
                              <span key={i} title={m.dispositivo}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border ${TIPO_MARCACION[m.tipo]?.cls}`}>
                                <span className="font-mono font-semibold">{m.hora}</span>
                                {TIPO_MARCACION[m.tipo]?.texto || m.tipo}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {resp && resp.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <PageNumbers page={page} totalPages={resp.totalPages} onPageChange={setPage} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
