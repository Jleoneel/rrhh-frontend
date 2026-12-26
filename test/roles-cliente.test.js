// N-18 — Roles por identificador de cargo; el menú coincide con el backend.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CARGO_IDS, CARGOS_ASIGNABLES, cargoPuedeActuarComo, esAsistenteUath, esGerente, esJefeArea, esResponsableUath } from "../src/shared/auth/roles.js";

test("roles por identificador, aunque cambie el nombre del cargo", () => {
  assert.equal(esAsistenteUath({ cargo_id: CARGO_IDS.AUXILIAR_UATH, cargo_nombre: "OTRO NOMBRE" }), true);
  assert.equal(esResponsableUath({ cargo_id: CARGO_IDS.RESPONSABLE_UATH }), true);
  assert.equal(esResponsableUath({ cargo_nombre: "RESPONSABLE DE LA UATH" }), false);
  for (const f of [esAsistenteUath, esResponsableUath, esGerente, esJefeArea]) assert.equal(f(null), false);
  assert.equal(cargoPuedeActuarComo(CARGO_IDS.AUXILIAR_UATH, CARGO_IDS.ASISTENTE_UATH), true);
  assert.equal(cargoPuedeActuarComo(CARGO_IDS.RESPONSABLE_UATH, CARGO_IDS.ASISTENTE_UATH), false);
});

test("cargos asignables sin repetir", () => {
  assert.equal(new Set(CARGOS_ASIGNABLES.map(([clave]) => clave)).size, 7);
});
