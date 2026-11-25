import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { Clock, Save, Loader2, Info, Utensils } from "lucide-react";
import api from "../../../shared/api/axios";
import BiometricosHeader from "../components/BiometricosHeader";
import { getHorario, guardarHorario } from "../hooks/biometricos.service";
import { DIAS_SEMANA } from "../hooks/biometricos.utils";

// Configuración del horario TEMPORAL general con el que se calcula la
// asistencia hasta que exista el módulo de horarios.
export default function HorarioTemporal() {
  const [form, setForm] = useState(null);
  const [regimenes, setRegimenes] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getHorario()
      .then(setForm)
      .catch((e) => setError(e.response?.data?.message || "No se pudo cargar el horario"));
    api.get("/catalogos/regimenes-laborales").then((r) => setRegimenes(r.data)).catch(() => {});
  }, []);

  const set = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const toggleDia = (iso) =>
    setForm((f) => ({
      ...f,
      dias_laborables: f.dias_laborables.includes(iso)
        ? f.dias_laborables.filter((d) => d !== iso)
        : [...f.dias_laborables, iso].sort(),
    }));

  const guardar = async () => {
    setGuardando(true);
    try {
      await guardarHorario({
        hora_entrada: form.hora_entrada,
        hora_salida: form.hora_salida,
        tolerancia_min: Number(form.tolerancia_min),
        margen_duplicado_min: Number(form.margen_duplicado_min),
        almuerzo_min: Number(form.almuerzo_min),
        almuerzo_max_min: Number(form.almuerzo_max_min),
        almuerzo_desde: form.almuerzo_desde,
        almuerzo_hasta: form.almuerzo_hasta,
        dias_laborables: form.dias_laborables,
        regimen_laboral_id: form.regimen_laboral_id,
      });
      setForm(await getHorario());
      Swal.fire({ icon: "success", title: "Horario guardado", timer: 1400, showConfirmButton: false });
    } catch (e) {
      Swal.fire("Error", e.response?.data?.message || "No se pudo guardar", "error");
    } finally {
      setGuardando(false);
    }
  };

  const inputCls =
    "w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white";

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto">
        <BiometricosHeader
          icon={Clock}
          titulo="Horario temporal"
          subtitulo="Horario general para calcular la asistencia mientras no existan horarios por servidor"
        />

        {error ? (
          <div className="p-4 rounded-xl bg-red-50 text-red-700 border border-red-200">{error}</div>
        ) : !form ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-6 space-y-6">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm">
              <Info size={18} className="shrink-0 mt-0.5" />
              <p>
                Es un horario <b>temporal y referencial</b>. Los cambios se aplican de inmediato a toda la asistencia,
                incluido el historial, porque se calcula al consultar.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Hora de entrada</span>
                <input type="time" value={form.hora_entrada} onChange={(e) => set("hora_entrada")(e.target.value)} className={`${inputCls} mt-1`} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Hora de salida</span>
                <input type="time" value={form.hora_salida} onChange={(e) => set("hora_salida")(e.target.value)} className={`${inputCls} mt-1`} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Tolerancia de entrada (min)</span>
                <input type="number" min="0" max="240" value={form.tolerancia_min}
                  onChange={(e) => set("tolerancia_min")(e.target.value)} className={`${inputCls} mt-1`} />
                <span className="text-xs text-gray-400">
                  Después de {form.hora_entrada} + {form.tolerancia_min || 0} min se cuenta atraso (desde {form.hora_entrada}).
                </span>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Marcaciones repetidas (min)</span>
                <input type="number" min="0" max="240" value={form.margen_duplicado_min}
                  onChange={(e) => set("margen_duplicado_min")(e.target.value)} className={`${inputCls} mt-1`} />
                <span className="text-xs text-gray-400">
                  Marcaciones del mismo día separadas por menos de esto cuentan como una sola.
                </span>
              </label>
            </div>

            <div>
              <span className="text-sm font-medium text-gray-700">Días laborables</span>
              <div className="flex flex-wrap gap-2 mt-2">
                {DIAS_SEMANA.map((d) => {
                  const activo = form.dias_laborables.includes(d.iso);
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      title={d.largo}
                      onClick={() => toggleDia(d.iso)}
                      className={`w-11 h-11 rounded-xl text-sm font-semibold border-2 transition-all ${
                        activo ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      {d.corto}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-gray-700">Aplica al régimen laboral</span>
              <select value={form.regimen_laboral_id || ""} onChange={(e) => set("regimen_laboral_id")(e.target.value)}
                className={`${inputCls} mt-1`}>
                <option value="" disabled>Selecciona un régimen</option>
                {regimenes.map((r) => (
                  <option key={r.id} value={r.id}>{r.nombre}</option>
                ))}
              </select>
              <span className="text-xs text-gray-400">Los servidores de otros regímenes no cuentan en Asistencia ni en el Panel.</span>
            </label>

            <div className="rounded-xl border border-gray-200 p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <Utensils size={16} className="text-gray-400" /> Almuerzo
              </div>
              <p className="text-xs text-gray-500">
                Marcarlo no es obligatorio y cada servidor almuerza a su hora. Dos marcaciones seguidas entre la entrada
                y la salida, dentro de la franja y separadas como máximo por la separación indicada, se toman como salida
                y regreso de almuerzo. Si no lo marca, se descuenta la duración permitida.
              </p>
              <div className="grid sm:grid-cols-2 gap-5">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Franja: desde</span>
                  <input type="time" value={form.almuerzo_desde} onChange={(e) => set("almuerzo_desde")(e.target.value)} className={`${inputCls} mt-1`} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Franja: hasta</span>
                  <input type="time" value={form.almuerzo_hasta} onChange={(e) => set("almuerzo_hasta")(e.target.value)} className={`${inputCls} mt-1`} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Duración permitida (min)</span>
                  <input type="number" min="0" max="240" value={form.almuerzo_min}
                    onChange={(e) => set("almuerzo_min")(e.target.value)} className={`${inputCls} mt-1`} />
                  <span className="text-xs text-gray-400">Lo que pase de esto se informa como "almuerzo excedido" (no es atraso).</span>
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">Separación máxima entre marcaciones (min)</span>
                  <input type="number" min="1" max="240" value={form.almuerzo_max_min}
                    onChange={(e) => set("almuerzo_max_min")(e.target.value)} className={`${inputCls} mt-1`} />
                  <span className="text-xs text-gray-400">Dos marcaciones más separadas que esto no se consideran almuerzo.</span>
                </label>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-gray-100">
              <p className="text-xs text-gray-400">
                Última modificación: {new Date(form.updated_at).toLocaleString("es-ES")}
                {form.actualizado_por ? ` · ${form.actualizado_por}` : ""}
              </p>
              <button
                onClick={guardar}
                disabled={guardando}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-60 shadow-md"
              >
                {guardando ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Guardar horario
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
