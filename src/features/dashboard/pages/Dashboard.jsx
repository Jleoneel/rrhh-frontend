import { useEffect, useState, useMemo, useCallback } from "react";
import { useOutletContext, Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  FileText,
  CheckCircle2,
  ListTodo,
  AlertTriangle,
  Fingerprint,
  Users,
  RefreshCw,
  GitBranch,
  Umbrella,
  Hourglass,
} from "lucide-react";
import dashboardAPI from "../hooks/dashboard";
import GraficoEstado from "../components/GraficoEstado";
import KpiTile from "../components/KpiTile";
import SeccionDashboard from "../components/SeccionDashboard";
import Novedades from "../components/Novedades";
import { useAuth } from "../../auth/AuthContext";
import { puedeVerRuta } from "../../../shared/auth/accesoRutas";
import { getPanel } from "../../biometricos/hooks/biometricos.service";
import {
  rangoPreset,
  PRESETS,
  formatearFecha,
  COLORES_ASISTENCIA,
} from "../../biometricos/hooks/biometricos.utils";
import {
  ejeProps,
  tooltipProps,
  COLOR_GRID,
} from "../../../shared/charts/estiloGraficos";

export default function Dashboard() {
  const { setHeaderConfig } = useOutletContext();
  const { user } = useAuth();
  const puedeVerBiometricos = puedeVerRuta(user, "/biometricos/asistencia");
  const puedeVerPermisos = puedeVerRuta(user, "/permisos/reporte");
  const puedeVerVacaciones = puedeVerRuta(user, "/permisos/reporte-vacaciones");

  useEffect(() => {
    setHeaderConfig({ title: "Dashboard", showNewAction: false, onNewAction: null });
  }, [setHeaderConfig]);

  const [resumen, setResumen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bio, setBio] = useState(null);
  const [bioLoading, setBioLoading] = useState(true);
  const [presetBio, setPresetBio] = useState("mes");
  const [permisos, setPermisos] = useState(null);
  const [permisosLoading, setPermisosLoading] = useState(true);
  const [vacaciones, setVacaciones] = useState(null);
  const [vacacionesLoading, setVacacionesLoading] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargarResumen = useCallback(() => dashboardAPI.getAccionesResumen(), []);
  const cargarBio = useCallback(
    () => (puedeVerBiometricos ? getPanel(rangoPreset(presetBio)) : Promise.resolve(null)),
    [puedeVerBiometricos, presetBio],
  );
  const cargarPermisos = useCallback(
    () => (puedeVerPermisos ? dashboardAPI.getPermisosResumen() : Promise.resolve(null)),
    [puedeVerPermisos],
  );
  const cargarVacaciones = useCallback(
    () => (puedeVerVacaciones ? dashboardAPI.getVacacionesResumen() : Promise.resolve(null)),
    [puedeVerVacaciones],
  );

  // Carga inicial.
  useEffect(() => {
    let cancelado = false;
    cargarResumen()
      .then((d) => !cancelado && setResumen(d))
      .catch((e) => console.error("Error cargando dashboard", e))
      .finally(() => !cancelado && setLoading(false));
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Biométricos: recarga cuando cambia el período elegido.
  useEffect(() => {
    if (!puedeVerBiometricos) {
      setBioLoading(false);
      return;
    }
    let cancelado = false;
    setBioLoading(true);
    cargarBio()
      .then((d) => !cancelado && setBio(d))
      .catch(() => !cancelado && setBio(null))
      .finally(() => !cancelado && setBioLoading(false));
    return () => {
      cancelado = true;
    };
  }, [puedeVerBiometricos, cargarBio]);

  // Permisos y Vacaciones: en secuencia, no en paralelo. El navegador abre
  // como mucho 6 conexiones por origen y este tab ya mantiene 3 streams SSE
  // de notificaciones; sumar aquí 2 solicitudes más en simultáneo (y hasta 4
  // contando resumen/biométricos) puede agotarlas y dejar el dashboard
  // "Cargando…" indefinidamente incluso en una sola pestaña.
  useEffect(() => {
    let cancelado = false;
    (async () => {
      if (puedeVerPermisos) {
        setPermisosLoading(true);
        try {
          const d = await cargarPermisos();
          if (!cancelado) setPermisos(d);
        } catch {
          if (!cancelado) setPermisos(null);
        } finally {
          if (!cancelado) setPermisosLoading(false);
        }
      } else {
        setPermisosLoading(false);
      }

      if (puedeVerVacaciones) {
        setVacacionesLoading(true);
        try {
          const d = await cargarVacaciones();
          if (!cancelado) setVacaciones(d);
        } catch {
          if (!cancelado) setVacaciones(null);
        } finally {
          if (!cancelado) setVacacionesLoading(false);
        }
      } else {
        setVacacionesLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [puedeVerPermisos, cargarPermisos, puedeVerVacaciones, cargarVacaciones]);

  // También en secuencia al actualizar, por la misma razón.
  const actualizar = async () => {
    setRefrescando(true);
    try {
      setResumen(await cargarResumen());
      if (puedeVerBiometricos) setBio(await cargarBio());
      if (puedeVerPermisos) setPermisos(await cargarPermisos());
      if (puedeVerVacaciones) setVacaciones(await cargarVacaciones());
    } catch (e) {
      console.error("Error actualizando dashboard", e);
    } finally {
      setRefrescando(false);
    }
  };

  const porDiaBio = useMemo(
    () =>
      (bio?.por_dia || []).map((x) => ({
        ...x,
        etiqueta: formatearFecha(x.fecha, { weekday: "short", day: "2-digit" }),
        titulo: formatearFecha(x.fecha, { weekday: "long", day: "2-digit", month: "long" }),
      })),
    [bio],
  );


  const total = Number(resumen?.total) || 0;
  const borrador = Number(resumen?.borrador) || 0;
  const enRevision = Number(resumen?.en_revision) || 0;
  const aprobadas = Number(resumen?.aprobadas) || 0;
  const rechazadas = Number(resumen?.rechazadas) || 0;
  const porGestionar = borrador + enRevision;
  const porcentajeAprobadas = total > 0 ? Math.round((aprobadas / total) * 100) : 0;
  const porcentajeRechazadas = total > 0 ? Math.round((rechazadas / total) * 100) : 0;

  const permisosTotal = Object.values(permisos?.resumen || {}).reduce((a, n) => a + n, 0);
  const permisosPendientes = permisos?.resumen?.PENDIENTE || 0;
  const permisosAprobados = permisos?.resumen?.APROBADO || 0;

  const vacacionesTotal = Object.values(vacaciones?.resumen || {}).reduce((a, n) => a + n, 0);
  const vacacionesPendientes = vacaciones?.resumen?.PENDIENTE || 0;
  const vacacionesAprobadas = vacaciones?.resumen?.APROBADO || 0;

  const novedades = useMemo(() => {
    const items = [];
    if (enRevision > 5) {
      items.push({ tono: "advertencia", texto: `${enRevision} acciones requieren revisión urgente`, href: "/acciones" });
    }
    if (borrador > 10) {
      items.push({ tono: "advertencia", texto: `${borrador} borradores pendientes por completar`, href: "/acciones" });
    }
    if (rechazadas > 3) {
      items.push({ tono: "advertencia", texto: `${rechazadas} acciones fueron insubsistentes`, href: "/acciones" });
    }
    if (puedeVerBiometricos && bio) {
      if (bio.resumen.incompletas > 0) {
        items.push({
          tono: "advertencia",
          texto: `${bio.resumen.incompletas} marcación(es) incompleta(s) por revisar`,
          href: "/biometricos/marcaciones",
        });
      }
      // Atrasos: oculto hasta nuevo aviso (depende del horario temporal).
    }
    if (puedeVerPermisos && permisos && permisosPendientes > 0) {
      items.push({
        tono: "advertencia",
        texto: `${permisosPendientes} solicitud(es) de permiso pendiente(s) de aprobación`,
        href: "/permisos/bandeja",
      });
    }
    if (puedeVerVacaciones && vacaciones && vacacionesPendientes > 0) {
      items.push({
        tono: "advertencia",
        texto: `${vacacionesPendientes} solicitud(es) de vacaciones pendiente(s) de aprobación`,
        href: "/permisos/bandeja-vacaciones",
      });
    }
    return items;
  }, [
    borrador,
    enRevision,
    rechazadas,
    bio,
    puedeVerBiometricos,
    puedeVerPermisos,
    permisos,
    permisosPendientes,
    puedeVerVacaciones,
    vacaciones,
    vacacionesPendientes,
  ]);

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[500px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-5"></div>
          <p className="text-slate-600 font-medium">Cargando dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Encabezado */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Resumen general</h1>
            <p className="text-sm text-slate-500">Indicadores de gestión de Talento Humano</p>
          </div>
          <button
            onClick={actualizar}
            disabled={refrescando}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-institucional bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 disabled:opacity-60 transition-colors shrink-0"
          >
            <RefreshCw size={15} className={refrescando ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiTile icon={FileText} label="Total de acciones" value={total} description="Solicitudes registradas" />
          <KpiTile
            icon={CheckCircle2}
            label="Aprobadas"
            value={aprobadas}
            description={`${porcentajeAprobadas}% del total`}
            tono="positivo"
          />
          <KpiTile
            icon={ListTodo}
            label="Por gestionar"
            value={porGestionar}
            description="Borrador y en revisión"
            tono={porGestionar > 0 ? "advertencia" : "positivo"}
          />
          {/* Puntualidad: oculta hasta nuevo aviso (depende del horario
              temporal). Mientras tanto se muestra Insubsistentes para todos. */}
          <KpiTile
            icon={AlertTriangle}
            label="Insubsistentes"
            value={rechazadas}
            description={`${porcentajeRechazadas}% del total`}
            tono={rechazadas > 0 ? "peligro" : "positivo"}
          />
        </div>

        {/* Acciones de Personal */}
        <SeccionDashboard icon={FileText} titulo="Acciones de Personal" subtitulo="Estado de las solicitudes">
          <GraficoEstado data={resumen || {}} />
        </SeccionDashboard>

        {/* Permisos y Vacaciones */}
        {(puedeVerPermisos || puedeVerVacaciones) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {puedeVerPermisos && (
              <SeccionDashboard
                icon={GitBranch}
                titulo="Permisos"
                subtitulo="Acumulado de solicitudes"
                accion={
                  <Link to="/permisos/reporte" className="text-sm text-blue-600 hover:underline whitespace-nowrap">
                    Ver reporte →
                  </Link>
                }
              >
                {permisosLoading && !permisos ? (
                  <div className="h-20 flex items-center justify-center text-sm text-slate-400">Cargando…</div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    <KpiTile icon={ListTodo} label="Total" value={permisosTotal} description="Solicitudes" />
                    <KpiTile
                      icon={Hourglass}
                      label="Pendientes"
                      value={permisosPendientes}
                      description="Por aprobar"
                      tono={permisosPendientes > 0 ? "advertencia" : "positivo"}
                    />
                    <KpiTile icon={CheckCircle2} label="Aprobados" value={permisosAprobados} description="Del total" tono="positivo" />
                  </div>
                )}
              </SeccionDashboard>
            )}

            {puedeVerVacaciones && (
              <SeccionDashboard
                icon={Umbrella}
                titulo="Vacaciones"
                subtitulo="Acumulado de solicitudes"
                accion={
                  <Link to="/permisos/reporte-vacaciones" className="text-sm text-blue-600 hover:underline whitespace-nowrap">
                    Ver reporte →
                  </Link>
                }
              >
                {vacacionesLoading && !vacaciones ? (
                  <div className="h-20 flex items-center justify-center text-sm text-slate-400">Cargando…</div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    <KpiTile icon={ListTodo} label="Total" value={vacacionesTotal} description="Solicitudes" />
                    <KpiTile
                      icon={Hourglass}
                      label="Pendientes"
                      value={vacacionesPendientes}
                      description="Por aprobar"
                      tono={vacacionesPendientes > 0 ? "advertencia" : "positivo"}
                    />
                    <KpiTile icon={CheckCircle2} label="Aprobadas" value={vacacionesAprobadas} description="Del total" tono="positivo" />
                  </div>
                )}
              </SeccionDashboard>
            )}
          </div>
        )}

        {/* Biométricos */}
        {puedeVerBiometricos && (
          <SeccionDashboard
            icon={Fingerprint}
            titulo="Biométricos"
            subtitulo="Asistencia del período"
            accion={
              <div className="flex items-center gap-3">
                <select
                  value={presetBio}
                  onChange={(e) => setPresetBio(e.target.value)}
                  className="text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 bg-white"
                >
                  {PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <Link to="/biometricos/asistencia" className="text-sm text-blue-600 hover:underline whitespace-nowrap">
                  Ver asistencia diaria →
                </Link>
              </div>
            }
          >
            {bioLoading && !bio ? (
              <div className="h-[200px] flex items-center justify-center text-sm text-slate-400">Cargando…</div>
            ) : (
              <div className={`transition-opacity ${bioLoading ? "opacity-60" : ""}`}>
                {/* Puntualidad/Atrasos y el ranking por unidad: ocultos
                    hasta nuevo aviso (dependen del horario temporal). */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <KpiTile icon={Users} label="Con marcaciones" value={bio?.resumen.personas ?? "—"} description="Personas" />
                  <KpiTile
                    icon={AlertTriangle}
                    label="Incompletos"
                    value={bio?.resumen.incompletas ?? "—"}
                    description="Marcaciones"
                    tono={bio?.resumen.incompletas > 0 ? "peligro" : "positivo"}
                  />
                </div>

                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Marcaciones incompletas por día</p>
                {porDiaBio.length > 1 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={porDiaBio} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="25%">
                      <CartesianGrid vertical={false} stroke={COLOR_GRID} />
                      <XAxis dataKey="etiqueta" {...ejeProps} />
                      <YAxis allowDecimals={false} {...ejeProps} axisLine={false} />
                      <Tooltip {...tooltipProps} labelFormatter={(_, p) => p?.[0]?.payload?.titulo} />
                      <Bar dataKey="incompletas" name="Incompleta" fill={COLORES_ASISTENCIA.incompleta} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[120px] flex items-center justify-center text-sm text-slate-400 bg-slate-50 rounded-lg">
                    {porDiaBio.length === 0 ? "Sin datos en el período" : "Datos insuficientes para mostrar una tendencia diaria"}
                  </div>
                )}
              </div>
            )}
          </SeccionDashboard>
        )}

        {/* Observaciones y alertas */}
        <SeccionDashboard icon={AlertTriangle} titulo="Novedades" subtitulo="Observaciones del período">
          <Novedades items={novedades} />
        </SeccionDashboard>
      </div>
    </div>
  );
}
