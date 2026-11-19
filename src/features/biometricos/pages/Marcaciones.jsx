import { useEffect, useState, useCallback, useRef } from "react";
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
  Download,
} from "lucide-react";
import Swal from "sweetalert2";
import api from "../../../shared/api/axios";
import StatCard from "../../../shared/components/ui/StatCard";
import PageNumbers from "../../../shared/components/ui/PageNumbers";
import BiometricosHeader from "../components/BiometricosHeader";
import FiltroPeriodo from "../components/FiltroPeriodo";
import { getMarcaciones, getDispositivos, exportarMarcaciones } from "../hooks/biometricos.service";
import { hojaReporte, descargarLibro, COLOR_TIPO } from "../hooks/exportarExcel";
import { rangoPreset, formatearFecha } from "../hooks/biometricos.utils";
import { textoVerificacion, textoEstado } from "../hooks/codigosZk";

// Cada cuánto se refresca la lista sola. 30 s alcanza para ver llegar las
// marcaciones casi en vivo (el equipo las envía al instante) y son solo
// dos consultas livianas por usuario con la pantalla abierta.
const AUTO_REFRESCO_MS = 30000;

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

// Marcaciones crudas tal como llegan de los equipos (todas, de cualquier
// régimen y también IDs sin mapear) — para revisión y auditoría.
export default function Marcaciones() {
  const [periodo, setPeriodo] = useState(rangoPreset("hoy"));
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

  const [actualizadoEn, setActualizadoEn] = useState(null);
  // Cada carga lleva un número; solo se aplica la respuesta de la más
  // reciente — evita que una actualización automática lenta pise el
  // resultado de un filtro que se cambió mientras tanto.
  const ultimaCarga = useRef(0);

  // silencioso: actualización automática — sin spinner y, si falla,
  // conserva los datos que ya se estaban viendo.
  const cargar = useCallback(
    async ({ silencioso = false } = {}) => {
      const id = ++ultimaCarga.current;
      if (!silencioso) {
        setLoading(true);
        setError("");
      }
      const filtros = {
        ...periodo,
        dispositivo_id: dispositivoId,
        unidad_organica_id: unidadId,
        mapeo,
        search,
      };
      try {
        const r = await getMarcaciones({ ...filtros, page, limit: 20 });
        if (id !== ultimaCarga.current) return;
        setResumen(r.resumen);
        setResp(r);
        setError("");
        setActualizadoEn(new Date());
      } catch (e) {
        if (id !== ultimaCarga.current || silencioso) return;
        setError(e.response?.data?.message || "No se pudieron cargar las marcaciones");
        setResp(null);
      } finally {
        if (id === ultimaCarga.current) setLoading(false);
      }
    },
    [periodo, dispositivoId, unidadId, mapeo, search, page],
  );

  // La búsqueda por texto espera a que se deje de escribir.
  useEffect(() => {
    const t = setTimeout(cargar, 300);
    return () => clearTimeout(t);
  }, [cargar]);

  // Actualización automática: solo en la página 1 (para no mover las filas
  // a quien está revisando otra página) y solo con la pestaña visible. El
  // cleanup del efecto detiene el intervalo al salir de esta pantalla.
  useEffect(() => {
    if (page !== 1) return undefined;
    const refrescar = () => {
      if (document.visibilityState === "visible") cargar({ silencioso: true });
    };
    const intervalo = setInterval(refrescar, AUTO_REFRESCO_MS);
    // Al volver a la pestaña, se actualiza enseguida.
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, [cargar, page]);

  const [exportando, setExportando] = useState(false);

  const exportar = async () => {
    setExportando(true);
    try {
      const { data: filas } = await exportarMarcaciones({
        ...periodo,
        dispositivo_id: dispositivoId,
        unidad_organica_id: unidadId,
        mapeo,
        search,
      });
      if (!filas.length) {
        Swal.fire({ toast: true, icon: "warning", text: "No hay datos para exportar", timer: 2000,
          showConfirmButton: false, position: "top-end" });
        return;
      }
      const filtroTxt = [
        `Del ${periodo.desde} al ${periodo.hasta}`,
        dispositivos.find((d) => d.id === dispositivoId)?.nombre,
        unidades.find((u) => u.id === unidadId)?.nombre,
        mapeo === "mapeado" ? "Solo identificadas" : mapeo === "sin_mapear" ? "Solo ID sin mapear" : null,
        search ? `Búsqueda: "${search}"` : null,
      ].filter(Boolean).join(" · ");

      const ws = hojaReporte({
        subtitulo: `MARCACIONES DE BIOMÉTRICOS (SIN PROCESAR) — ${filtroTxt}`,
        columnas: [
          { titulo: "Fecha", ancho: 12 },
          { titulo: "Hora", ancho: 10 },
          { titulo: "Cédula", ancho: 13 },
          { titulo: "Servidor", ancho: 34, texto: true },
          { titulo: "Unidad", ancho: 30, texto: true },
          { titulo: "ID en equipo", ancho: 14 },
          { titulo: "Nombre en equipo", ancho: 20, texto: true },
          { titulo: "Dispositivo", ancho: 24, texto: true },
          { titulo: "N.º de serie", ancho: 17 },
          { titulo: "Ubicación", ancho: 22, texto: true },
          { titulo: "Verificación", ancho: 12 },
          { titulo: "Tipo (equipo)", ancho: 14 },
          { titulo: "Recibido en HPVCB", ancho: 19 },
        ],
        filas: filas.map((m) => [
          m.fecha,
          m.hora,
          m.cedula || "",
          m.nombres || "ID sin mapear",
          m.unidad_organica || "",
          m.pin,
          m.nombre_en_dispositivo || "",
          m.dispositivo,
          m.numero_serie,
          m.ubicacion || "",
          textoVerificacion(m.verificacion),
          textoEstado(m.estado_crudo) || "No definido",
          m.recibido_en,
        ]),
        estiloCelda: (i, c) =>
          c === 3 && !filas[i].nombres ? { ...COLOR_TIPO.atraso, bold: true } : undefined,
      });
      descargarLibro(`marcaciones_biometricos_${periodo.desde}_a_${periodo.hasta}.xlsx`, [
        { nombre: "Marcaciones", ws },
      ]);
    } catch (e) {
      Swal.fire("Error", e.response?.data?.message || "No se pudo exportar", "error");
    } finally {
      setExportando(false);
    }
  };

  const conFiltro = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const data = resp?.data || [];
  const selectCls =
    "w-full md:w-[200px] border-2 border-gray-200 rounded-xl pl-9 pr-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white text-sm";

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
      <BiometricosHeader
        icon={ListChecks}
        titulo="Marcaciones"
        subtitulo="Registro crudo de todas las marcaciones recibidas"
      >
        <button
          onClick={exportar}
          disabled={exportando}
          className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all shadow-md text-sm font-medium disabled:opacity-60"
        >
          {exportando ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          Exportar Excel
        </button>
      </BiometricosHeader>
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
        <FiltroPeriodo
          desde={periodo.desde}
          hasta={periodo.hasta}
          onChange={(r) => {
            setPeriodo(r);
            setPage(1);
          }}
        />
        <div className="flex flex-col lg:flex-row gap-4 flex-wrap mt-4">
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
            {resp?.total ?? 0} marcación(es)
          </span>
          <p className="text-xs text-gray-500 mt-0.5">
            Todas las marcaciones tal como llegan de los equipos, sin aplicar horario.
          </p>
          {actualizadoEn && (
            <p className="text-xs text-gray-400 mt-1">
              Actualizado a las {actualizadoEn.toLocaleTimeString("es-ES")} ·{" "}
              {page === 1
                ? `se actualiza solo cada ${AUTO_REFRESCO_MS / 1000} s`
                : "actualización automática solo en la página 1"}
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
        ) : (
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
