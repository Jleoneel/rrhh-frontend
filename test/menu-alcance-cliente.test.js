// 01B.4A (D-06; §2.1 de la matriz, P4-02) — Visibilidad del menú coherente con
// el alcance del backend (test/auth/regresion/alcance-informacion.test.js del
// backend). El menú no es un control de acceso: solo evita ofrecer opciones
// que el backend deja vacías o deniega. Datos ficticios.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { verCronogramaVacaciones } from "../src/shared/components/Layout/menuAlcance.js";

describe("01B.4A — menú: Cronograma de Vacaciones", () => {
  test("lo ven ADM, RESP, ASIS (y equivalentes), Gerente y jefes", () => {
    for (const k of ["esAdmin", "esResponsableUATH", "esAsistenteUATH", "esGerente", "esJefe"]) {
      assert.equal(verCronogramaVacaciones({ [k]: true }), true, k);
    }
  });

  test("no lo ve un firmante sin jefatura ni esos cargos; valores no booleanos no cuentan", () => {
    assert.equal(verCronogramaVacaciones({}), false);
    assert.equal(verCronogramaVacaciones(), false);
    assert.equal(verCronogramaVacaciones({ esJefe: false, esGerente: false }), false);
    assert.equal(verCronogramaVacaciones({ esJefe: "true", esAdmin: 1 }), false);
  });

  test("contrato estático: toda entrada del cronograma en el menú usa la regla común", async () => {
    const fuente = await readFile(new URL("../src/shared/components/Layout/Sidebar.jsx", import.meta.url), "utf8");
    const entradas = [...fuente.matchAll(/\.\.\.\(([^?]+)\?\s*\[\s*\{\s*title: "Cronograma de Vacaciones"/g)];
    assert.equal(entradas.length, 3, "las tres ramas del menú (jefe de área, Gerente, resto de firmantes)");
    for (const [, condicion] of entradas) assert.equal(condicion.trim(), "verCronograma");
    assert.match(fuente, /const verCronograma = verCronogramaVacaciones\(\{[\s\S]*?esGerente,[\s\S]*?\}\);/);
  });
});
