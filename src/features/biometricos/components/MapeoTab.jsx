import { useEffect, useState, useCallback } from "react";
import AsyncSelect from "react-select/async";
import Swal from "sweetalert2";
import { Loader2, Link2, Unlink, AlertTriangle, CheckCircle, Search } from "lucide-react";
import {
  getUsuariosDispositivo,
  mapearUsuario,
  buscarServidores,
} from "../hooks/biometricos.service";
import PageNumbers from "../../../shared/components/ui/PageNumbers";

const ORIGEN = {
  AUTO_CEDULA: { texto: "Automático (cédula)", cls: "bg-green-50 text-green-700 border-green-200" },
  MANUAL: { texto: "Manual", cls: "bg-blue-50 text-blue-700 border-blue-200" },
};

const cargarOpciones = (q) =>
  buscarServidores(q).then((rows) =>
    rows.map((s) => ({
      value: s.id,
      label: `${s.nombres} · ${s.cedula}${s.unidad_organica ? ` · ${s.unidad_organica}` : ""}`,
    })),
  );

// Mapeo del ID interno de cada equipo (PIN) → servidor de HPVCB. Si el
// PIN es la cédula de un servidor activo, se mapea solo al llegar; el
// resto se asigna aquí a mano. El mapeo aplica a todo el historial de ese
// PIN en ese equipo.
export default function MapeoTab() {
  const [estado, setEstado] = useState("sin_mapear");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await getUsuariosDispositivo({ estado, search, page, limit: 20 });
      setRows(resp.data);
      setTotalPages(resp.totalPages);
    } catch {
      setRows([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [estado, search, page]);

  // Cambiar de filtro o buscar siempre vuelve a la página 1.
  useEffect(() => {
    setPage(1);
  }, [estado, search]);

  useEffect(() => {
    const t = setTimeout(cargar, 300);
    return () => clearTimeout(t);
  }, [cargar]);

  const guardar = async (fila, servidorId) => {
    try {
      await mapearUsuario(fila.id, servidorId);
      setEditando(null);
      Swal.fire({
        icon: "success",
        title: servidorId ? "ID mapeado" : "Mapeo quitado",
        timer: 1400,
        showConfirmButton: false,
      });
      cargar();
    } catch (e) {
      Swal.fire("Error", e.response?.data?.message || "No se pudo guardar", "error");
    }
  };

  const quitar = async (fila) => {
    const r = await Swal.fire({
      icon: "warning",
      title: "¿Quitar el mapeo?",
      text: `Las marcaciones del ID ${fila.pin} volverán a mostrarse como "ID sin mapear".`,
      showCancelButton: true,
      confirmButtonText: "Quitar",
      cancelButtonText: "Cancelar",
    });
    if (r.isConfirmed) guardar(fila, null);
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-200 bg-linear-to-r from-gray-50 to-white flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
        <div>
          <span className="font-semibold text-gray-900">IDs registrados en los equipos</span>
          <p className="text-xs text-gray-500 mt-0.5">
            Si el ID del equipo es la cédula de un servidor activo, se mapea automáticamente.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {[
            ["sin_mapear", "Sin mapear"],
            ["mapeado", "Mapeados"],
            ["", "Todos"],
          ].map(([v, t]) => (
            <button
              key={v}
              onClick={() => setEstado(v)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border-2 ${
                estado === v
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {t}
            </button>
          ))}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ID o nombre..."
              className="border-2 border-gray-200 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <div className="p-16 text-center text-gray-500">
          {estado === "sin_mapear" ? (
            <span className="inline-flex items-center gap-2">
              <CheckCircle className="text-green-500" size={18} /> No hay IDs pendientes de mapear
            </span>
          ) : (
            "No hay registros"
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
                {["Dispositivo", "ID en equipo", "Nombre en equipo", "Marcaciones", "Servidor HPVCB", ""].map((h) => (
                  <th key={h} className="text-left px-6 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((f) => (
                <tr key={f.id} className="hover:bg-blue-50/40 align-top">
                  <td className="px-6 py-4 text-sm text-gray-600">{f.dispositivo}</td>
                  <td className="px-6 py-4 font-mono text-sm text-gray-800">{f.pin}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{f.nombre_en_dispositivo || "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-700">
                    {f.marcaciones}
                    {f.ultima_marcacion && (
                      <p className="text-xs text-gray-400">
                        última {f.ultima_marcacion.slice(0, 10)} {f.ultima_marcacion.slice(11, 16)}
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm min-w-[320px]">
                    {editando === f.id ? (
                      <AsyncSelect
                        autoFocus
                        cacheOptions
                        loadOptions={cargarOpciones}
                        placeholder="Buscar por nombre o cédula..."
                        noOptionsMessage={({ inputValue }) =>
                          inputValue.length < 2 ? "Escribe al menos 2 caracteres" : "Sin resultados"
                        }
                        loadingMessage={() => "Buscando..."}
                        onChange={(op) => op && guardar(f, op.value)}
                        menuPortalTarget={document.body}
                        styles={{ menuPortal: (b) => ({ ...b, zIndex: 9999 }) }}
                      />
                    ) : f.servidor_id ? (
                      <div>
                        <p className="font-medium text-gray-900">{f.nombres}</p>
                        <p className="text-xs text-gray-500 font-mono">{f.cedula}</p>
                        {ORIGEN[f.mapeo_origen] && (
                          <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[11px] border ${ORIGEN[f.mapeo_origen].cls}`}>
                            {ORIGEN[f.mapeo_origen].texto}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">
                        <AlertTriangle size={12} /> ID sin mapear
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {editando === f.id ? (
                      <button onClick={() => setEditando(null)} className="text-sm text-gray-500 hover:text-gray-700">
                        Cancelar
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditando(f.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 text-xs font-medium"
                        >
                          <Link2 size={13} /> {f.servidor_id ? "Cambiar" : "Mapear"}
                        </button>
                        {f.servidor_id && (
                          <button
                            onClick={() => quitar(f)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-50 text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-100 text-xs font-medium"
                          >
                            <Unlink size={13} /> Quitar
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
          <PageNumbers page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
