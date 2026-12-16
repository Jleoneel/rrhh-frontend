// 01B.4A — B-01: el reporte de vacaciones distingue el alcance operativo (la
// fila) del documental (el PDF). Contraparte del backend:
// test/auth/regresion/vacaciones-documental.test.js. Datos ficticios.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  accionDocumentoFila,
  tieneDocumentoDisponible,
  TEXTO_SIN_ACCESO_DOCUMENTO,
} from "../src/features/permisos/documentosVacacion.js";

describe("01B.4A B-01 — reporte de vacaciones: operativo frente a documental", () => {
  test("solo un true estricto del backend concede la descarga", () => {
    assert.equal(tieneDocumentoDisponible({ documento_disponible: true }), true);
    for (const v of [false, null, undefined, "true", 1, {}]) {
      assert.equal(tieneDocumentoDisponible({ documento_disponible: v }), false, String(v));
    }
    assert.equal(tieneDocumentoDisponible(undefined), false);
  });

  test("fila con PDF para su estado: DESCARGAR con acceso documental; SIN_ACCESO si es solo operativa", () => {
    for (const estado of ["PENDIENTE_JEFE", "PENDIENTE_GERENTE", "PENDIENTE_UATH", "APROBADO"]) {
      assert.equal(accionDocumentoFila({ estado, documento_disponible: true }), "DESCARGAR", estado);
      assert.equal(accionDocumentoFila({ estado, documento_disponible: false }), "SIN_ACCESO", estado);
      // Un backend anterior sin la marca no concede descarga (falla de forma segura).
      assert.equal(accionDocumentoFila({ estado }), "SIN_ACCESO", estado);
    }
  });

  test("NEGADO y estados desconocidos no ofrecen nada en la fila", () => {
    assert.equal(accionDocumentoFila({ estado: "NEGADO", documento_disponible: true }), "NINGUNA");
    assert.equal(accionDocumentoFila({ estado: "OTRO", documento_disponible: true }), "NINGUNA");
    assert.equal(accionDocumentoFila(undefined), "NINGUNA");
  });

  test("contrato estático: la pantalla usa la regla común en la fila, en la descarga y en la ayuda del ZIP", async () => {
    const fuente = await readFile(
      new URL("../src/features/permisos/pages/vacaciones/ReporteVacaciones.jsx", import.meta.url),
      "utf8",
    );
    // La columna PDF decide con accionDocumentoFila, no con el estado a secas.
    assert.match(fuente, /accionDocumentoFila\(v\) === "DESCARGAR" \?/);
    assert.match(fuente, /accionDocumentoFila\(v\) === "SIN_ACCESO" \?/);
    assert.doesNotMatch(fuente, /v\.estado\.startsWith\("PENDIENTE"\) \|\|\s*v\.estado === "APROBADO" \?/);
    // La descarga individual se corta antes de pedir nada si la fila es solo operativa.
    assert.match(fuente, /const handleDescargarPdf = async \(v\) => \{\s*\/\/[^\n]*\n\s*if \(!tieneDocumentoDisponible\(v\)\) return;/);
    // La ayuda del ZIP explica que solo trae los documentos con acceso.
    assert.match(fuente, /title=\{AYUDA_ZIP_DOCUMENTAL\}/);
    assert.match(fuente, /\{TEXTO_SIN_ACCESO_DOCUMENTO\}/);
    assert.ok(TEXTO_SIN_ACCESO_DOCUMENTO.length > 0);
  });
});
