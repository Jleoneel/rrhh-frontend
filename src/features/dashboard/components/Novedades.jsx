import { Link } from "react-router-dom";
import { Info, AlertTriangle, CheckCircle2 } from "lucide-react";

const ESTILO = {
  info: { icon: Info, chip: "bg-blue-50 text-blue-600" },
  advertencia: { icon: AlertTriangle, chip: "bg-amber-50 text-amber-600" },
  positivo: { icon: CheckCircle2, chip: "bg-emerald-50 text-emerald-600" },
};

// Lista compacta de novedades/observaciones calculadas a partir de los
// datos reales del Dashboard (Acciones de Personal y Biométricos). Cada
// item es { tono: "info"|"advertencia"|"positivo", texto, href? }.
export default function Novedades({ items }) {
  if (!items.length) {
    return (
      <p className="text-sm text-slate-500">
        Sin novedades por el momento. El sistema se encuentra dentro de parámetros normales.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item, idx) => {
        const { icon: Icon, chip } = ESTILO[item.tono] || ESTILO.info;
        const contenido = (
          <div className="flex items-start gap-3 py-2.5">
            <div className={`p-1.5 rounded-md shrink-0 ${chip}`}>
              <Icon size={14} />
            </div>
            <p className="text-sm text-slate-700">{item.texto}</p>
          </div>
        );
        return (
          <li key={idx}>
            {item.href ? (
              <Link to={item.href} className="block -mx-2 px-2 rounded-lg hover:bg-slate-50 transition-colors">
                {contenido}
              </Link>
            ) : (
              contenido
            )}
          </li>
        );
      })}
    </ul>
  );
}
