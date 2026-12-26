// Solo «Personal» exige saldo (decisión del PO, 2026-12-26).
import { test } from "node:test";
import assert from "node:assert/strict";
import { superaSaldo } from "../src/shared/utils/permisoConSaldo.js";

test("solo el permiso Personal se bloquea por saldo", () => {
  const sin = { horas_disponibles: "0" };
  assert.equal(superaSaldo({ tipoNombre: "Personal", horas: 1, saldo: sin }), true);
  assert.equal(superaSaldo({ tipoNombre: "Personal", horas: 1, saldo: null }), true);
  assert.equal(superaSaldo({ tipoNombre: "Personal", horas: 8, saldo: { horas_disponibles: "8.00" } }), false);
  for (const tipoNombre of ["Enfermedad", "Calamidad Doméstica", undefined]) {
    assert.equal(superaSaldo({ tipoNombre, horas: 8, saldo: sin }), false, tipoNombre);
  }
});
