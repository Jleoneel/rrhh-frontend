import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { tooltipProps } from "../../../shared/charts/estiloGraficos";

// Colores de estado de Acciones de Personal (no confundir Borrador con En
// revisión: son estados distintos del flujo de firma).
const COLOR_ESTADO = {
  borrador: "#64748B", // slate-500: gris azulado, estado inicial neutro
  en_revision: "#F59E0B", // amber-500
  aprobadas: "#10B981", // emerald-500
  rechazadas: "#EF4444", // red-500
};

export default function GraficoEstadoDonut({ data }) {
  const total = Number(data.total) || 0;
  const borrador = Number(data.borrador) || 0;
  const en_revision = Number(data.en_revision) || 0;
  const aprobadas = Number(data.aprobadas) || 0;
  const rechazadas = Number(data.rechazadas) || 0;
  const procesadas = aprobadas + rechazadas;
  const pendientes = borrador + en_revision;
  const porcentajeProcesado = total > 0 ? Math.round((procesadas / total) * 100) : 0;

  const estados = [
    { nombre: "Borrador", valor: borrador, color: COLOR_ESTADO.borrador },
    { nombre: "En revisión", valor: en_revision, color: COLOR_ESTADO.en_revision },
    { nombre: "Aprobadas", valor: aprobadas, color: COLOR_ESTADO.aprobadas },
    { nombre: "Insubsistentes", valor: rechazadas, color: COLOR_ESTADO.rechazadas },
  ];

  // Sin solicitudes aún: un anillo gris en vez de un pastel vacío.
  const sinDatos = total === 0;
  const dataPie = sinDatos ? [{ nombre: "Sin datos", valor: 1, color: "#E2E8F0" }] : estados;

  let observacion;
  if (sinDatos) {
    observacion = "Aún no hay solicitudes registradas en el sistema.";
  } else if (borrador > aprobadas + en_revision) {
    observacion = "Hay una alta cantidad de borradores pendientes. Se recomienda completarlos e iniciar su firma.";
  } else if (en_revision > 5) {
    observacion = "Existen varias acciones en revisión que requieren atención prioritaria.";
  } else {
    observacion = "El flujo de aprobación se encuentra dentro de parámetros normales.";
  }

  return (
    <div>
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Donut Chart */}
        <div className="relative w-44 h-44 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={dataPie}
                dataKey="valor"
                nameKey="nombre"
                innerRadius={56}
                outerRadius={76}
                startAngle={90}
                endAngle={-270}
                paddingAngle={dataPie.filter((e) => e.valor > 0).length > 1 ? 3 : 0}
                stroke="none"
              >
                {dataPie.map((e) => (
                  <Cell key={e.nombre} fill={e.color} />
                ))}
              </Pie>
              {!sinDatos && (
                <Tooltip
                  {...tooltipProps}
                  formatter={(valor, nombre) => [
                    `${valor} (${total > 0 ? Math.round((valor / total) * 100) : 0}%)`,
                    nombre,
                  ]}
                />
              )}
            </PieChart>
          </ResponsiveContainer>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-2xl font-bold text-slate-900">{total}</span>
            <span className="text-sm text-slate-500">Total</span>
          </div>
        </div>

        {/* Leyenda */}
        <div className="flex-1 space-y-2.5 w-full">
          {estados.map((estado) => {
            const porcentaje = total > 0 ? Math.round((estado.valor / total) * 100) : 0;

            return (
              <div key={estado.nombre} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: estado.color }}
                  />
                  <span className="text-sm font-medium text-slate-700">
                    {estado.nombre}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-semibold text-slate-900">{estado.valor}</span>
                  <span className="text-xs text-slate-500 ml-1.5">
                    ({porcentaje}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Procesamiento */}
      <div className="mt-6 pt-5 border-t border-slate-100">
        <div className="flex items-center justify-between text-sm mb-1.5">
          <span className="text-slate-600">
            Procesadas: <span className="font-semibold text-slate-900">{procesadas} de {total}</span>
          </span>
          <span className="text-slate-600">
            Pendientes: <span className="font-semibold text-amber-600">{pendientes}</span>
          </span>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
            style={{ width: `${porcentajeProcesado}%` }}
          />
        </div>
      </div>

      <div className="mt-4 p-3 bg-slate-50 rounded-lg">
        <p className="text-sm text-slate-600">
          <span className="font-semibold">Análisis:</span> {observacion}
        </p>
      </div>
    </div>
  );
}
