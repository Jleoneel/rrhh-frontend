import { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  AlarmClock,
  Building2,
  RefreshCw,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import api from "../../../shared/api/axios";
import StatCard from "../../../shared/components/ui/StatCard";
import BiometricosHeader from "../components/BiometricosHeader";
import FiltroPeriodo from "../components/FiltroPeriodo";
import { getPanel, getHorario } from "../hooks/biometricos.service";
import {
  PRESETS,
  rangoPreset,
  formatearFecha,
  minutosATexto,
} from "../hooks/biometricos.utils";

// Colores de estado (paleta de estado de la guía de gráficos: bien /
// advertencia / serio / crítico) — reservados para el significado, y
// siempre acompañados de leyenda con texto.
const C = {
  puntual: "#0ca30c",
  atraso: "#fab219",
  anticipada: "#ec835a",
  incompleta: "#d03b3b",
  magnitud: "#2563eb",
  grid: "#e1e0d9",
  eje: "#c3c2b7",
  texto: "#6b7280",
};

const PRESETS_PANEL = PRESETS.filter((p) => ["semana", "mes", "30dias"].includes(p.id));

const ejeProps = {
  tick: { fill: C.texto, fontSize: 12 },
  axisLine: { stroke: C.eje },
  tickLine: false,
};

const tooltipProps = {
  cursor: { fill: "rgba(37, 99, 235, 0.06)" },
  contentStyle: {
    borderRadius: 12,
    border: "1px solid #e5e7eb",
    boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
    fontSize: 13,
  },
};

// "07:45" → minutos desde medianoche (para rellenar tramos vacíos).
const aMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const aHora = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function Tarjeta({ titulo, subtitulo, children, accion }) {
  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="font-semibold text-gray-900">{titulo}</h2>
          {subtitulo && <p className="text-xs text-gray-500 mt-0.5">{subtitulo}</p>}
        </div>
        {accion}
      </div>
      {children}
    </div>
  );
}

const SinDatos = () => (
  <div className="h-[260px] flex items-center justify-center text-sm text-gray-400">
    Sin datos en el período
  </div>
);

// Panel del módulo Biométricos: cifras y gráficos del período elegido. Todo sobre el régimen del horario temporal (LOSEP).
export default function PanelBiometricos() {
  const [periodo, setPeriodo] = useState(rangoPreset("mes"));
  const [unidadId, setUnidadId] = useState("");
  const [unidades, setUnidades] = useState([]);
  const [horario, setHorario] = useState(null);
  const [d, setD] = useState(null);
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
      setD(await getPanel({ ...periodo, unidad_organica_id: unidadId }));
    } catch (e) {
      setError(e.response?.data?.message || "No se pudo cargar el panel");
    } finally {
      setLoading(false);
    }
  }, [periodo, unidadId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const porDia = useMemo(
    () =>
      (d?.por_dia || []).map((x) => ({
        ...x,
        etiqueta: formatearFecha(x.fecha, { weekday: "short", day: "2-digit" }),
        titulo: formatearFecha(x.fecha, { weekday: "long", day: "2-digit", month: "long" }),
      })),
    [d],
  );

  // Rellena los tramos de 15 min sin entradas entre el primero y el último,
  // para que el eje sea continuo.
  const entradas = useMemo(() => {
    const filas = d?.distribucion_entradas || [];
    if (!filas.length) return [];
    const mapa = Object.fromEntries(filas.map((f) => [f.tramo, f]));
    const out = [];
    for (let m = aMin(filas[0].tramo); m <= aMin(filas[filas.length - 1].tramo); m += 15) {
      const t = aHora(m);
      out.push(mapa[t] || { tramo: t, a_tiempo: 0, con_atraso: 0 });
    }
    return out;
  }, [d]);

  const totalLaborable = porDia.reduce(
    (a, x) => a + x.puntuales + x.atrasos + x.salidas_anticipadas + x.incompletas,
    0,
  );
  const puntualidad = totalLaborable
    ? Math.round((porDia.reduce((a, x) => a + x.puntuales, 0) / totalLaborable) * 100)
    : null;

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <BiometricosHeader
          icon={LayoutDashboard}
          titulo="Panel de asistencia"
          subtitulo="Resumen de marcaciones de los biométricos"
          horario={horario}
        >
          <button
            onClick={cargar}
            className="p-3 bg-white hover:bg-gray-50 rounded-xl transition-all shadow-md hover:shadow-lg"
            title="Actualizar"
          >
            <RefreshCw size={18} className="text-gray-500" />
          </button>
        </BiometricosHeader>

        {error && <div className="mb-6 p-4 rounded-xl bg-red-50 text-red-700 border border-red-200">{error}</div>}

        {/* Período */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-5 mb-6 flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
          <FiltroPeriodo desde={periodo.desde} hasta={periodo.hasta} onChange={setPeriodo} presets={PRESETS_PANEL} />
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <select
              value={unidadId}
              onChange={(e) => setUnidadId(e.target.value)}
              className="w-full lg:w-[240px] border-2 border-gray-200 rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-sm"
            >
              <option value="">Todas las unidades</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>{u.nombre}</option>
              ))}
            </select>
          </div>
        </div>

        {loading && !d ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-12 w-12 text-blue-600 animate-spin" />
          </div>
        ) : (
          <div className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
            {/* Cifras del período */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
                <p className="text-gray-500 text-sm font-medium mb-1">Puntualidad del período</p>
                <p className="text-4xl font-bold text-gray-900">{puntualidad === null ? "—" : `${puntualidad}%`}</p>
                <p className="text-xs text-gray-400 mt-2">de {totalLaborable} registro(s) en días laborables</p>
              </div>
              <StatCard label="Personas con marcaciones" value={d?.resumen.personas ?? "—"} icon={Users} color="blue" />
              <StatCard label="Atrasos" value={d?.resumen.atrasos ?? "—"} icon={AlarmClock} color="amber"
                trend={d?.resumen.minutos_atraso ? `${minutosATexto(d.resumen.minutos_atraso)} acumulados` : undefined} />
              <StatCard label="Registros incompletos" value={d?.resumen.incompletas ?? "—"} icon={AlertTriangle} color="red" />
            </div>

            {/* Asistencia por día */}
            <Tarjeta
              titulo="Asistencia por día"
              subtitulo="Cada persona cuenta una vez por día, en una sola categoría (días laborables)"
              accion={
                <Link to="/biometricos/asistencia" className="text-sm text-blue-600 hover:underline whitespace-nowrap">
                  Ver detalle →
                </Link>
              }
            >
              {porDia.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={porDia} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="25%">
                    <CartesianGrid vertical={false} stroke={C.grid} />
                    <XAxis dataKey="etiqueta" {...ejeProps} />
                    <YAxis allowDecimals={false} {...ejeProps} axisLine={false} />
                    <Tooltip {...tooltipProps} labelFormatter={(_, p) => p?.[0]?.payload?.titulo} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 13, color: C.texto }} />
                    <Bar dataKey="puntuales" name="Puntual" stackId="d" fill={C.puntual} stroke="#fff" strokeWidth={2} />
                    <Bar dataKey="atrasos" name="Con atraso" stackId="d" fill={C.atraso} stroke="#fff" strokeWidth={2} />
                    <Bar dataKey="salidas_anticipadas" name="Salida anticipada" stackId="d" fill={C.anticipada} stroke="#fff" strokeWidth={2} />
                    <Bar dataKey="incompletas" name="Incompleta" stackId="d" fill={C.incompleta} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <SinDatos />
              )}
            </Tarjeta>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Distribución de entradas */}
              <Tarjeta
                titulo="¿A qué hora llegan?"
                subtitulo={
                  horario
                    ? `Entradas por tramos de 15 min · horario ${horario.hora_entrada} + ${horario.tolerancia_min} min de tolerancia`
                    : "Entradas por tramos de 15 min"
                }
              >
                {entradas.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={entradas} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap={2}>
                      <CartesianGrid vertical={false} stroke={C.grid} />
                      <XAxis dataKey="tramo" {...ejeProps} />
                      <YAxis allowDecimals={false} {...ejeProps} axisLine={false} />
                      <Tooltip {...tooltipProps} labelFormatter={(t) => `Desde las ${t}`} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: 13, color: C.texto }} />
                      <Bar dataKey="a_tiempo" name="A tiempo" stackId="e" fill={C.puntual} stroke="#fff" strokeWidth={2} />
                      <Bar dataKey="con_atraso" name="Con atraso" stackId="e" fill={C.atraso} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <SinDatos />
                )}
              </Tarjeta>

              {/* Atrasos por unidad */}
              <Tarjeta titulo="Unidades con más atrasos" subtitulo="Cantidad de días con atraso en el período (top 10)">
                {d?.unidades?.length ? (
                  <ResponsiveContainer width="100%" height={Math.max(160, d.unidades.length * 40)}>
                    <BarChart data={d.unidades} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
                      <CartesianGrid horizontal={false} stroke={C.grid} />
                      <XAxis type="number" allowDecimals={false} {...ejeProps} />
                      <YAxis
                        type="category"
                        dataKey="unidad_organica"
                        width={170}
                        {...ejeProps}
                        tickFormatter={(v) => (v && v.length > 24 ? `${v.slice(0, 23)}…` : v || "Sin unidad")}
                      />
                      <Tooltip
                        {...tooltipProps}
                        formatter={(v, _, p) => [`${v} día(s) · ${minutosATexto(p.payload.minutos)}`, "Atrasos"]}
                      />
                      <Bar dataKey="atrasos" name="Atrasos" fill={C.magnitud} radius={[0, 4, 4, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <SinDatos />
                )}
              </Tarjeta>
            </div>

            {/* Personas con más atrasos */}
            <Tarjeta titulo="Personas con más atrasos" subtitulo="Top 10 del período">
              {d?.personas?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        {["Servidor", "Unidad", "Días con atraso", "Minutos acumulados"].map((h) => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase tracking-wider">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {d.personas.map((p, i) => (
                        <tr key={p.servidor_id} className="hover:bg-blue-50/40">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-600 text-xs font-semibold flex items-center justify-center">
                                {i + 1}
                              </span>
                              <div>
                                <p className="text-sm font-medium text-gray-900">{p.nombres}</p>
                                <p className="text-xs text-gray-500 font-mono">{p.cedula}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600">{p.unidad_organica || "—"}</td>
                          <td className="px-4 py-3 text-sm font-semibold text-gray-900">{p.atrasos}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">{minutosATexto(p.minutos)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-gray-400 py-6 text-center">Sin atrasos en el período</p>
              )}
            </Tarjeta>
          </div>
        )}
      </div>
    </div>
  );
}
