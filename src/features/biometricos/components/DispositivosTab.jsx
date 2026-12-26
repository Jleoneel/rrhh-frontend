import { useEffect, useState, useCallback } from "react";
import Swal from "sweetalert2";
import { Loader2, Cpu, Wifi, WifiOff, ShieldCheck, ShieldAlert, Pencil, Save, X } from "lucide-react";
import api from "../../../shared/api/axios";
import { getDispositivos, actualizarDispositivo } from "../hooks/biometricos.service";

// El equipo consulta al servidor cada ~10 s; si no se sabe de él en este
// lapso se considera desconectado.
const MINUTOS_EN_LINEA = 2;

const enLinea = (d) =>
  d.ultima_conexion && Date.now() - new Date(d.ultima_conexion).getTime() < MINUTOS_EN_LINEA * 60000;

const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString("es-ES", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";

// Equipos que se han conectado a HPVCB. Un equipo nuevo aparece solo al
// primer contacto, pero NO registra marcaciones hasta que se autoriza
// aquí (mientras tanto las conserva y las reenvía al autorizarlo).
export default function DispositivosTab() {
  const [rows, setRows] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState(null); // { id, nombre, ubicacion, unidad_organica_id }

  const cargar = useCallback(async () => {
    try {
      setRows(await getDispositivos());
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
    api.get("/catalogos/unidades-organicas").then((r) => setUnidades(r.data)).catch(() => {});
    // Refresca el estado en línea / última conexión.
    const t = setInterval(cargar, 30000);
    return () => clearInterval(t);
  }, [cargar]);

  const guardar = async (d, cambios) => {
    try {
      await actualizarDispositivo(d.id, {
        nombre: d.nombre,
        ubicacion: d.ubicacion,
        unidad_organica_id: d.unidad_organica_id,
        ...cambios,
      });
      setEdit(null);
      cargar();
    } catch (e) {
      Swal.fire("Error", e.response?.data?.message || "No se pudo guardar", "error");
    }
  };

  const cambiarAutorizacion = async (d) => {
    const autorizar = !d.autorizado;
    const r = await Swal.fire({
      icon: autorizar ? "question" : "warning",
      title: autorizar ? "¿Autorizar este equipo?" : "¿Quitar autorización?",
      text: autorizar
        ? `El equipo ${d.numero_serie} podrá registrar marcaciones en HPVCB.`
        : "El equipo dejará de registrar marcaciones nuevas (las conservará hasta volver a autorizarlo).",
      showCancelButton: true,
      confirmButtonText: autorizar ? "Autorizar" : "Quitar",
      cancelButtonText: "Cancelar",
    });
    if (r.isConfirmed) guardar(d, { autorizado: autorizar });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-16 text-center text-gray-500">
        <Cpu className="mx-auto mb-3 text-gray-400" size={40} />
        Ningún equipo se ha conectado todavía.
        <p className="text-sm text-gray-400 mt-2">
          En el equipo: Comunicación → Servidor en la nube (ADMS), con la IP y el puerto de este servidor.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {rows.map((d) => {
        const online = enLinea(d);
        const editando = edit?.id === d.id;
        return (
          <div key={d.id} className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-linear-to-br from-indigo-500 to-indigo-600 rounded-xl shadow">
                  <Cpu className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{d.nombre || "Sin nombre"}</p>
                  <p className="text-xs text-gray-500 font-mono">SN {d.numero_serie}</p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  online ? "bg-green-50 text-green-700 border-green-200" : "bg-gray-100 text-gray-600 border-gray-200"
                }`}
              >
                {online ? <Wifi size={12} /> : <WifiOff size={12} />}
                {online ? "En línea" : "Desconectado"}
              </span>
            </div>

            {!d.autorizado && (
              <div className="mt-4 flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                <ShieldAlert size={16} className="mt-0.5 shrink-0" />
                Equipo pendiente de autorización: sus marcaciones no se registran todavía.
              </div>
            )}

            {editando ? (
              <div className="mt-4 space-y-3">
                <input
                  value={edit.nombre || ""}
                  onChange={(e) => setEdit({ ...edit, nombre: e.target.value })}
                  placeholder="Nombre (ej. Biométrico Emergencia)"
                  className="w-full border-2 border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  value={edit.ubicacion || ""}
                  onChange={(e) => setEdit({ ...edit, ubicacion: e.target.value })}
                  placeholder="Ubicación (ej. Planta baja, ingreso principal)"
                  className="w-full border-2 border-gray-200 rounded-lg px-3 py-2 text-sm"
                />
                <select
                  value={edit.unidad_organica_id || ""}
                  onChange={(e) => setEdit({ ...edit, unidad_organica_id: e.target.value })}
                  className="w-full border-2 border-gray-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="">Sin unidad asociada</option>
                  {unidades.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setEdit(null)} className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 border border-gray-200 rounded-lg">
                    <X size={14} /> Cancelar
                  </button>
                  <button
                    onClick={() => guardar(d, edit)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                  >
                    <Save size={14} /> Guardar
                  </button>
                </div>
              </div>
            ) : (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-gray-500">Ubicación</dt>
                <dd className="text-gray-800">{d.ubicacion || "—"}</dd>
                <dt className="text-gray-500">Unidad</dt>
                <dd className="text-gray-800">{d.unidad_organica || "—"}</dd>
                <dt className="text-gray-500">Modelo</dt>
                <dd className="text-gray-800">{d.modelo || "—"}</dd>
                <dt className="text-gray-500">Firmware</dt>
                <dd className="text-gray-800 font-mono text-xs">{d.firmware || "—"}</dd>
                <dt className="text-gray-500">Última IP</dt>
                <dd className="text-gray-800 font-mono">{d.ip_ultima || "—"}</dd>
                <dt className="text-gray-500">Última conexión</dt>
                <dd className="text-gray-800">{fechaHora(d.ultima_conexion)}</dd>
                <dt className="text-gray-500">Marcaciones</dt>
                <dd className="text-gray-800 font-semibold">{d.total_marcaciones}</dd>
                <dt className="text-gray-500">IDs sin mapear</dt>
                <dd className={d.pines_sin_mapear ? "text-amber-700 font-semibold" : "text-gray-800"}>
                  {d.pines_sin_mapear}
                </dd>
              </dl>
            )}

            {!editando && (
              <div className="mt-5 flex gap-2 justify-end">
                <button
                  onClick={() =>
                    setEdit({ id: d.id, nombre: d.nombre, ubicacion: d.ubicacion, unidad_organica_id: d.unidad_organica_id })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <Pencil size={13} /> Editar
                </button>
                <button
                  onClick={() => cambiarAutorizacion(d)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                    d.autorizado
                      ? "text-gray-600 border-gray-200 hover:bg-gray-50"
                      : "text-white bg-green-600 border-green-600 hover:bg-green-700"
                  }`}
                >
                  {d.autorizado ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />}
                  {d.autorizado ? "Quitar autorización" : "Autorizar"}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
