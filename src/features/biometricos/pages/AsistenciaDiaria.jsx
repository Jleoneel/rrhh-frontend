import { useEffect, useState, useCallback } from "react";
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
  minutosATexto,
  minutosAHHMM,
  etiquetasDia,
  DIAS_SEMANA,
} from "../hooks/biometricos.utils";

const ESTADOS_FILTRO = [
  { value: "", label: "Todos los estados" },
  { value: "puntual", label: "Puntual" },
  { value: "atraso", label: "Con atraso" },
  { value: "salida_anticipada", label: "Salida anticipada" },
  { value: "incompleta", label: "Incompleta (sin entrada/salida)" },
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
          { titulo: "Horas trabajadas (h:mm)", ancho: 13 },
          { titulo: "Atraso (min)", ancho: 10 },
          { titulo: "Salida anticipada (min)", ancho: 12 },
          { titulo: "Estado", ancho: 32, texto: true },
          { titulo: "Marcaciones", ancho: 11 },
          { titulo: "Dispositivo(s)", ancho: 24, texto: true },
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
          minutosAHHMM(f.minutos_trabajados),
          f.atraso_min,
          f.salida_anticipada_min,
          etiquetas[i].map((e) => e.texto).join("; "),
          f.marcaciones,
          f.dispositivos,
        ]),
        estiloCelda: (i, c) => {
          if (c === 10) return { ...COLOR_TIPO[etiquetas[i][0]?.tipo], bold: true };
          if (c === 8 && filas[i].atraso_min > 0) return { texto: COLOR_TIPO.atraso.texto, bold: true };
          if (c === 9 && filas[i].salida_anticipada_min > 0) return { texto: COLOR_TIPO.anticipada.texto, bold: true };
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
          { titulo: "Minutos de atraso", ancho: 10 },
          { titulo: "Días con salida anticipada", ancho: 12 },
          { titulo: "Minutos de salida anticipada", ancho: 12 },
          { titulo: "Días incompletos", ancho: 11 },
          { titulo: "Días no laborables con marcación", ancho: 13 },
          { titulo: "Horas trabajadas (h:mm)", ancho: 13 },
        ],
        filas: resumenServ.map((r) => [
          r.cedula, r.nombres, r.unidad_organica || "",
          r.dias_laborables, r.dias_puntuales, r.dias_atraso, r.minutos_atraso,
          r.dias_salida_anticipada, r.minutos_salida_anticipada, r.dias_incompletos,
          r.dias_no_laborables, minutosAHHMM(r.minutos_trabajados),
        ]),
        estiloCelda: (i, c) =>
          (c === 5 || c === 6) && resumenServ[i].dias_atraso > 0
            ? { texto: COLOR_TIPO.atraso.texto, bold: true }
            : undefined,
      });

      const dias = horario?.dias_laborables
        ?.map((d) => DIAS_SEMANA.find((x) => x.iso === d)?.largo).join(", ");
      const criterios = hojaCriterios("CRITERIOS DEL REPORTE", [
        ["Período", `Del ${periodo.desde} al ${periodo.hasta}`],
        ["Filtros aplicados", filtroTxt],
        ["Horario temporal", horario ? `${horario.hora_entrada} a ${horario.hora_salida} (${dias})` : ""],
        ["Tolerancia de entrada", horario ? `${horario.tolerancia_min} min; pasada la tolerancia, el atraso se cuenta desde ${horario.hora_entrada}` : ""],
        ["Régimen incluido", horario?.regimen_laboral || ""],
        ["Almuerzo descontado", horario ? `${horario.almuerzo_inicio} a ${horario.almuerzo_fin}` : ""],
        ["Entrada / salida", "Primera y última marcación del día"],
        ["Jornada en curso", horario ? `El día de hoy, antes de las ${horario.hora_salida}, solo se registra la entrada (estado En jornada); la salida se calcula pasada esa hora` : ""],
        ["Una sola marcación", "Antes de la mitad de la jornada cuenta como entrada (Sin salida); desde la mitad, como salida (Sin entrada)"],
        ["Marcaciones repetidas", horario ? `Separadas por menos de ${horario.margen_duplicado_min} min cuentan como una` : ""],
        ["No incluye", "Días sin ninguna marcación (ausencias), permisos ni vacaciones; IDs de biométrico sin mapear"],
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
              Entrada = primera marcación del día, salida = última. Las horas trabajadas descuentan el almuerzo
              {horario ? ` (${horario.almuerzo_inicio}–${horario.almuerzo_fin})` : ""}.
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
                    {["Fecha", "Servidor", "Unidad", "Entrada", "Salida", "Horas", "Estado"].map((h) => (
                      <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.map((f) => (
                    <tr key={`${f.fecha}-${f.servidor_id}`} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-5 py-4 text-sm text-gray-600 font-medium whitespace-nowrap">
                        {formatearFecha(f.fecha)}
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
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-800 font-semibold whitespace-nowrap">
                        {minutosATexto(f.minutos_trabajados)}
                        {f.minutos_despues_salida > 0 && (
                          <p className="text-[11px] font-normal text-gray-400">
                            +{minutosATexto(f.minutos_despues_salida)} después de la salida
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4"><EstadoDia r={f} /></td>
                    </tr>
                  ))}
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
