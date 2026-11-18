import { useEffect, useState, useCallback } from "react";
import {
  Calendar,
  Search,
  Building2,
  Cpu,
  Filter,
  RefreshCw,
  Loader2,
  ListChecks,
  Users,
  AlertTriangle,
  User,
  LogIn,
  LogOut,
} from "lucide-react";
import api from "../../../shared/api/axios";
import StatCard from "../../../shared/components/ui/StatCard";
import PageNumbers from "../../../shared/components/ui/PageNumbers";
import {
  getMarcaciones,
  getResumenDiario,
  getDispositivos,
} from "../hooks/biometricos.service";
import { textoVerificacion, textoEstado } from "../hooks/codigosZk";

// Fecha local YYYY-MM-DD (sin pasar por UTC, que en Ecuador corre el día).
const fechaLocal = (d) => d.toLocaleDateString("en-CA");
const haceDias = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return fechaLocal(d);
};

// "2026-11-18T15:22:19" (hora local del equipo, sin zona) → partes, sin
// convertir de huso horario.
const formatearFecha = (ymd) => {
  const [y, m, d] = ymd.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-ES", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function Persona({ fila }) {
  if (fila.servidor_id) {
    return (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
          <User size={14} className="text-blue-600" />
        </div>
        <div>
          <p className="font-medium text-gray-900 text-sm">{fila.nombres}</p>
          <p className="text-xs text-gray-500 font-mono">{fila.cedula}</p>
        </div>
      </div>
    );
  }
  const pin = fila.pin ?? fila.pin_sin_mapear;
  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
        <AlertTriangle size={14} className="text-amber-600" />
      </div>
      <div>
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
          ID sin mapear
        </span>
        <p className="text-xs text-gray-500 mt-0.5">
          ID <span className="font-mono">{pin}</span>
          {fila.nombre_en_dispositivo ? ` · "${fila.nombre_en_dispositivo}"` : ""}
        </p>
      </div>
    </div>
  );
}

export default function MarcacionesTab({ vista }) {
  const [desde, setDesde] = useState(haceDias(7));
  const [hasta, setHasta] = useState(fechaLocal(new Date()));
  const [dispositivoId, setDispositivoId] = useState("");
  const [unidadId, setUnidadId] = useState("");
  const [mapeo, setMapeo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [dispositivos, setDispositivos] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [resp, setResp] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getDispositivos().then(setDispositivos).catch(() => setDispositivos([]));
    api
      .get("/catalogos/unidades-organicas")
      .then((r) => setUnidades(r.data))
      .catch(() => setUnidades([]));
  }, []);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError("");
    const filtros = {
      desde,
      hasta,
      dispositivo_id: dispositivoId,
      unidad_organica_id: unidadId,
      mapeo,
      search,
    };
    try {
      // Las tarjetas de resumen salen siempre del listado crudo (sobre
      // todos los registros filtrados, no solo la página).
      const crudo = await getMarcaciones({ ...filtros, page: vista === "marcaciones" ? page : 1, limit: 20 });
      setResumen(crudo.resumen);
      setResp(vista === "marcaciones" ? crudo : await getResumenDiario({ ...filtros, page, limit: 20 }));
    } catch (e) {
      setError(e.response?.data?.message || "No se pudieron cargar las marcaciones");
      setResp(null);
    } finally {
      setLoading(false);
    }
  }, [vista, desde, hasta, dispositivoId, unidadId, mapeo, search, page]);

  // Al cambiar entre "Marcaciones" y "Resumen diario" se vuelve a la
  // página 1 (los filtros se conservan).
  useEffect(() => setPage(1), [vista]);

  // La búsqueda por texto espera a que se deje de escribir.
  useEffect(() => {
    const t = setTimeout(cargar, 300);
    return () => clearTimeout(t);
  }, [cargar]);

  const conFiltro = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const data = resp?.data || [];
  const selectCls =
    "w-full md:w-[200px] border-2 border-gray-200 rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-sm";

  return (
    <>
      {/* Resumen */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
        <StatCard label="Marcaciones" value={resumen?.total ?? "—"} icon={ListChecks} color="blue" />
        <StatCard label="Personas identificadas" value={resumen?.personas ?? "—"} icon={Users} color="green" />
        <StatCard
          label="Marcaciones sin mapear"
          value={resumen?.sin_mapear ?? "—"}
          icon={AlertTriangle}
          color="amber"
          onClick={() => {
            setMapeo("sin_mapear");
            setPage(1);
          }}
        />
        <StatCard label="Dispositivos" value={resumen?.dispositivos ?? "—"} icon={Cpu} color="indigo" />
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-5 mb-6">
        <div className="flex flex-col lg:flex-row gap-4 flex-wrap">
          <div className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-2 border border-gray-200">
            <Calendar size={18} className="text-blue-500" />
            <input
              type="date"
              value={desde}
              max={hasta}
              onChange={conFiltro(setDesde)}
              className="bg-transparent border-none focus:outline-none text-gray-700 font-medium"
            />
            <span className="text-gray-400 text-sm">→</span>
            <input
              type="date"
              value={hasta}
              min={desde}
              onChange={conFiltro(setHasta)}
              className="bg-transparent border-none focus:outline-none text-gray-700 font-medium"
            />
          </div>

          <div className="relative">
            <Cpu className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <select value={dispositivoId} onChange={conFiltro(setDispositivoId)} className={selectCls}>
              <option value="">Todos los dispositivos</option>
              {dispositivos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre || d.numero_serie}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <select value={unidadId} onChange={conFiltro(setUnidadId)} className={selectCls}>
              <option value="">Todas las unidades</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <select value={mapeo} onChange={conFiltro(setMapeo)} className={selectCls}>
              <option value="">Todas</option>
              <option value="mapeado">Solo identificadas</option>
              <option value="sin_mapear">Solo ID sin mapear</option>
            </select>
          </div>

          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={conFiltro(setSearch)}
              placeholder="Buscar por nombre, cédula o ID del equipo..."
              className="w-full border-2 border-gray-200 rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>

          <button
            onClick={cargar}
            className="p-3 bg-white hover:bg-gray-50 rounded-xl border-2 border-gray-200 transition-all"
            title="Actualizar"
          >
            <RefreshCw size={16} className="text-gray-500" />
          </button>
        </div>
        {unidadId && (
          <p className="text-xs text-gray-400 mt-3">
            El filtro por unidad solo incluye marcaciones de IDs ya mapeados a un servidor.
          </p>
        )}
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-linear-to-r from-gray-50 to-white">
          <span className="font-semibold text-gray-900">
            {resp?.total ?? 0}{" "}
            {vista === "marcaciones" ? "marcación(es)" : "registro(s) persona-día"}
          </span>
          {vista === "diario" && (
            <p className="text-xs text-gray-500 mt-0.5">
              Entrada y salida inferidas por orden: primera y última marcación del día (el equipo no las define y aún no hay horarios).
            </p>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-12 w-12 text-blue-600 animate-spin mb-4" />
            <p className="text-gray-500 font-medium">Cargando marcaciones...</p>
          </div>
        ) : error ? (
          <div className="p-16 text-center text-red-600">{error}</div>
        ) : data.length === 0 ? (
          <div className="p-20 text-center">
            <div className="inline-flex p-6 bg-gray-100 rounded-2xl mb-4">
              <ListChecks className="h-12 w-12 text-gray-400" />
            </div>
            <p className="text-gray-500 font-medium text-lg">No hay marcaciones en este rango</p>
            <p className="text-sm text-gray-400 mt-1">Prueba con otras fechas o filtros</p>
          </div>
        ) : vista === "marcaciones" ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
                  {["Fecha", "Hora", "Persona", "Unidad", "Dispositivo", "Verificación", "Tipo (equipo)"].map((h) => (
                    <th key={h} className="text-left px-6 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.map((m) => (
                  <tr key={m.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-600 font-medium whitespace-nowrap">
                      {formatearFecha(m.fecha_hora)}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-mono bg-gray-100 px-2 py-1 rounded-lg text-gray-800">
                        {m.fecha_hora.slice(11, 19)}
                      </span>
                    </td>
                    <td className="px-6 py-4"><Persona fila={m} /></td>
                    <td className="px-6 py-4 text-sm text-gray-600">{m.unidad_organica || "—"}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {m.dispositivo}
                      {m.ubicacion && <p className="text-xs text-gray-400">{m.ubicacion}</p>}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium">
                        {textoVerificacion(m.verificacion)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {textoEstado(m.estado_crudo) || <span className="text-gray-400">No definido</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
                  {["Fecha", "Persona", "Unidad", "Primera (entrada)", "Última (salida)", "Marcaciones", "Dispositivos"].map((h) => (
                    <th key={h} className="text-left px-6 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.map((r) => (
                  <tr
                    key={`${r.fecha}-${r.servidor_id || r.pin_sin_mapear}-${r.dispositivos}`}
                    className="hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="px-6 py-4 text-sm text-gray-600 font-medium whitespace-nowrap">
                      {formatearFecha(r.fecha)}
                    </td>
                    <td className="px-6 py-4"><Persona fila={r} /></td>
                    <td className="px-6 py-4 text-sm text-gray-600">{r.unidad_organica || "—"}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm font-mono bg-green-50 text-green-700 px-2 py-1 rounded-lg">
                        <LogIn size={12} /> {r.primera}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {r.cantidad > 1 ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-mono bg-red-50 text-red-700 px-2 py-1 rounded-lg">
                          <LogOut size={12} /> {r.ultima}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Solo una marcación</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700 font-semibold">{r.cantidad}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{r.dispositivos}</td>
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
    </>
  );
}
