import { Calendar } from "lucide-react";
import { PRESETS, rangoPreset } from "../hooks/biometricos.utils";

// Botones de período rápido (Hoy, Ayer, Esta semana, ...) + rango manual.
// Controlado: recibe desde/hasta y avisa con onChange({ desde, hasta }).
export default function FiltroPeriodo({ desde, hasta, onChange, presets = PRESETS }) {
  const activo = presets.find((p) => {
    const r = rangoPreset(p.id);
    return r.desde === desde && r.hasta === hasta;
  })?.id;

  return (
    <div className="flex flex-col xl:flex-row gap-3 xl:items-center">
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.id}
            onClick={() => onChange(rangoPreset(p.id))}
            className={`px-3 py-2 rounded-xl text-sm font-medium border-2 transition-all ${
              activo === p.id
                ? "bg-blue-600 border-blue-600 text-white shadow"
                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-2 border border-gray-200 w-fit">
        <Calendar size={18} className="text-blue-500" />
        <input
          type="date"
          value={desde}
          max={hasta}
          onChange={(e) => e.target.value && onChange({ desde: e.target.value, hasta })}
          className="bg-transparent border-none focus:outline-none text-gray-700 font-medium text-sm"
        />
        <span className="text-gray-400 text-sm">→</span>
        <input
          type="date"
          value={hasta}
          min={desde}
          onChange={(e) => e.target.value && onChange({ desde, hasta: e.target.value })}
          className="bg-transparent border-none focus:outline-none text-gray-700 font-medium text-sm"
        />
      </div>
    </div>
  );
}
