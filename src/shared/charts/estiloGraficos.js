// Estilo común de gráficos (recharts) para que los paneles del sistema no
// diverjan visualmente: mismo aspecto de grilla, eje y tooltip en todos lados.
const COLOR_EJE = "#c3c2b7";

export const COLOR_TEXTO_EJE = "#6b7280";
export const COLOR_GRID = "#e1e0d9";

export const ejeProps = {
  tick: { fill: COLOR_TEXTO_EJE, fontSize: 12 },
  axisLine: { stroke: COLOR_EJE },
  tickLine: false,
};

export const tooltipProps = {
  cursor: { fill: "rgba(37, 99, 235, 0.06)" },
  contentStyle: {
    borderRadius: 12,
    border: "1px solid #e5e7eb",
    boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
    fontSize: 13,
  },
};
