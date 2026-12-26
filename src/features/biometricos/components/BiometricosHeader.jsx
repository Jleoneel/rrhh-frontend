import { useEffect } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Clock } from "lucide-react";

// Encabezado común de las pantallas de Biométricos. También fija el
// título de la barra superior (MainLayout) con el mismo nombre, para que
// barra, página y menú digan lo mismo. Si recibe `horario` muestra el
// chip del horario temporal vigente (enlaza a su configuración).
export default function BiometricosHeader({
  // eslint-disable-next-line no-unused-vars
  icon: Icon,
  titulo,
  subtitulo,
  horario,
  children,
}) {
  const { setHeaderConfig } = useOutletContext() || {};

  useEffect(() => {
    setHeaderConfig?.({ title: titulo, showNewAction: false, onNewAction: null });
  }, [setHeaderConfig, titulo]);

  return (
    <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="p-4 bg-linear-to-br from-blue-600 to-blue-700 rounded-2xl shadow-xl shadow-blue-200">
          <Icon className="h-8 w-8 text-white" />
        </div>
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight">{titulo}</h1>
          {subtitulo && <p className="text-gray-500 mt-1">{subtitulo}</p>}
          {horario && (
            <Link
              to="/biometricos/horario"
              title="Horario temporal general (editar)"
              className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium hover:bg-blue-100"
            >
              <Clock size={12} />
              Horario temporal {horario.hora_entrada}–{horario.hora_salida} · tolerancia{" "}
              {horario.tolerancia_min} min · {horario.regimen_laboral?.replace(/^\d+\./, "")}
            </Link>
          )}
        </div>
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}
