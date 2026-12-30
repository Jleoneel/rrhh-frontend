const TONOS = {
  neutral: { chip: "bg-blue-50 text-blue-600", dot: "bg-blue-500" },
  positivo: { chip: "bg-emerald-50 text-emerald-600", dot: "bg-emerald-500" },
  advertencia: { chip: "bg-amber-50 text-amber-600", dot: "bg-amber-500" },
  peligro: { chip: "bg-red-50 text-red-600", dot: "bg-red-500" },
};

// Tarjeta KPI compacta del Dashboard: ícono, etiqueta, valor y descripción,
// con una marca de color opcional cuando el valor tiene una lectura buena/
// mala (p. ej. puntualidad baja). No se reutiliza fuera del Dashboard: el
// resto del sistema usa shared/components/ui/StatCard.jsx.
export default function KpiTile({
  // eslint-disable-next-line no-unused-vars
  icon: Icon,
  label,
  value,
  description,
  tono = "neutral",
}) {
  const estilo = TONOS[tono] || TONOS.neutral;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
      <div className="flex items-start justify-between">
        <div className={`p-2 rounded-lg ${estilo.chip}`}>
          <Icon size={18} />
        </div>
        {tono !== "neutral" && (
          <span className={`w-2 h-2 rounded-full ${estilo.dot}`} aria-hidden="true" />
        )}
      </div>
      <p className="text-sm text-slate-500 mt-3">{label}</p>
      <p className="text-2xl font-bold text-slate-900 mt-0.5">{value}</p>
      {description && <p className="text-xs text-slate-500 mt-1">{description}</p>}
    </div>
  );
}
