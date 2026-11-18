import { useState } from "react";
import { Fingerprint, ListChecks, CalendarDays, Link2, Cpu } from "lucide-react";
import MarcacionesTab from "../components/MarcacionesTab";
import MapeoTab from "../components/MapeoTab";
import DispositivosTab from "../components/DispositivosTab";

const TABS = [
  { id: "marcaciones", label: "Marcaciones", icon: ListChecks },
  { id: "diario", label: "Resumen diario", icon: CalendarDays },
  { id: "mapeo", label: "Mapeo de IDs", icon: Link2 },
  { id: "dispositivos", label: "Dispositivos", icon: Cpu },
];

// Módulo Biométricos v1: solo visualización de marcaciones crudas que
// llegan de los equipos ZKTeco (ADMS). Sin horarios todavía — no hay
// atrasos ni faltas, solo lo que marcó cada persona y dónde.
export default function Biometricos() {
  const [tab, setTab] = useState("marcaciones");

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex items-center gap-4">
          <div className="p-4 bg-linear-to-br from-blue-600 to-blue-700 rounded-2xl shadow-xl shadow-blue-200">
            <Fingerprint className="h-8 w-8 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
              Biométricos
            </h1>
            <p className="text-gray-500 mt-1">
              Marcaciones recibidas desde los equipos biométricos
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {TABS.map((t) => {
            const Icon = t.icon;
            const activo = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                  activo
                    ? "bg-blue-600 border-blue-600 text-white shadow-md"
                    : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </div>

        {(tab === "marcaciones" || tab === "diario") && (
          <MarcacionesTab vista={tab} />
        )}
        {tab === "mapeo" && <MapeoTab />}
        {tab === "dispositivos" && <DispositivosTab />}
      </div>
    </div>
  );
}
