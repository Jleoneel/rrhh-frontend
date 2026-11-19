// xlsx-js-style (no "xlsx" a secas, que ignora los estilos) — mismo
// acabado que los reportes de Permisos y Vacaciones: título del hospital,
// línea de filtros, encabezado azul, bordes finos y franjas alternadas.
import * as XLSX from "xlsx-js-style";

const TITULO_HOSPITAL = "HOSPITAL PROVINCIAL DE PORTOVIEJO DR. VERDI CEVALLOS BALDA";
const BORDE = { style: "thin", color: { rgb: "94A3B8" } };
const BORDES = { top: BORDE, bottom: BORDE, left: BORDE, right: BORDE };
const AZUL_TEXTO = "1E3A8A";
const AZUL_HEADER = "2563EB";
const AZUL_SUBHEADER = "DBEAFE";
const GRIS_ZEBRA = "F8FAFC";

// Colores por tipo de etiqueta (mismos tonos que los badges en pantalla).
export const COLOR_TIPO = {
  puntual: { bg: "DCFCE7", texto: "166534" },
  atraso: { bg: "FEF3C7", texto: "92400E" },
  anticipada: { bg: "FFEDD5", texto: "9A3412" },
  incompleta: { bg: "FEE2E2", texto: "991B1B" },
  info: { bg: "DBEAFE", texto: "1E40AF" },
  neutro: { bg: "F3F4F6", texto: "4B5563" },
  justificado: { bg: "E0E7FF", texto: "3730A3" },
  permiso: { bg: "E0F2FE", texto: "075985" },
  pendiente: { bg: "F3F4F6", texto: "4B5563" },
  alerta: { bg: "F3E8FF", texto: "6B21A8" },
};

// columnas: [{ titulo, ancho, texto }] — texto: alineado a la izquierda.
// estiloCelda(iFila, iCol) → { bg, texto, bold } | undefined (opcional).
export function hojaReporte({ subtitulo, columnas, filas, estiloCelda }) {
  const aoa = [[TITULO_HOSPITAL], [subtitulo], columnas.map((c) => c.titulo), ...filas];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const n = columnas.length;
  ws["!merges"] = [
    { s: { c: 0, r: 0 }, e: { c: n - 1, r: 0 } },
    { s: { c: 0, r: 1 }, e: { c: n - 1, r: 1 } },
  ];

  for (let r = 0; r < aoa.length; r++) {
    for (let c = 0; c < n; c++) {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (!ws[ref]) ws[ref] = { t: "s", v: "" };
      if (r === 0) {
        ws[ref].s = {
          font: { name: "Calibri", sz: 14, bold: true, color: { rgb: "1E293B" } },
          alignment: { horizontal: "center", vertical: "center" },
          border: BORDES,
        };
      } else if (r === 1) {
        ws[ref].s = {
          font: { name: "Calibri", sz: 11, bold: true, color: { rgb: AZUL_TEXTO } },
          alignment: { horizontal: "center", vertical: "center", wrapText: true },
          border: BORDES,
          fill: { fgColor: { rgb: AZUL_SUBHEADER } },
        };
      } else if (r === 2) {
        ws[ref].s = {
          font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "FFFFFF" } },
          alignment: { horizontal: "center", vertical: "center", wrapText: true },
          border: BORDES,
          fill: { fgColor: { rgb: AZUL_HEADER } },
        };
      } else {
        const i = r - 3;
        const extra = estiloCelda?.(i, c);
        ws[ref].s = {
          font: {
            name: "Calibri",
            sz: 10,
            bold: !!extra?.bold,
            color: { rgb: extra?.texto || "1E293B" },
          },
          alignment: {
            horizontal: columnas[c].texto ? "left" : "center",
            vertical: "center",
            wrapText: !!columnas[c].texto,
          },
          border: BORDES,
          fill: { fgColor: { rgb: extra?.bg || (i % 2 ? GRIS_ZEBRA : "FFFFFF") } },
        };
      }
    }
  }
  ws["!cols"] = columnas.map((c) => ({ wch: c.ancho || 14 }));
  ws["!rows"] = [{ hpt: 26 }, { hpt: 30 }, { hpt: 30 }];
  return ws;
}

// Hoja simple de dos columnas (clave / valor) para documentar criterios y
// filtros del reporte.
export function hojaCriterios(subtitulo, pares) {
  return hojaReporte({
    subtitulo,
    columnas: [
      { titulo: "Criterio", ancho: 34, texto: true },
      { titulo: "Valor", ancho: 90, texto: true },
    ],
    filas: pares,
    estiloCelda: (_, c) => (c === 0 ? { bold: true } : undefined),
  });
}

export function descargarLibro(nombreArchivo, hojas) {
  const wb = XLSX.utils.book_new();
  hojas.forEach(({ nombre, ws }) => XLSX.utils.book_append_sheet(wb, ws, nombre));
  XLSX.writeFile(wb, nombreArchivo);
}
