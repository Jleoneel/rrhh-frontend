// N-18 — Roles por identificador de cargo; el menú coincide con el backend.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CARGO_IDS, CARGOS_ASIGNABLES, cargoPuedeActuarComo, esAsistenteUath, esGerente, esJefeArea, esResponsableUath } from "../src/shared/auth/roles.js";

test("roles por identificador, aunque cambie el nombre del cargo", () => {
  assert.equal(esAsistenteUath({ cargo_id: CARGO_IDS.AUXILIAR_UATH, cargo_nombre: "OTRO NOMBRE" }), true);
  assert.equal(esResponsableUath({ cargo_id: CARGO_IDS.RESPONSABLE_UATH }), true);
  assert.equal(esResponsableUath({ cargo_nombre: "RESPONSABLE DE LA UATH" }), false);
  for (const f of [esAsistenteUath, esResponsableUath, esGerente, esJefeArea]) assert.equal(f(null), false);
  assert.equal(cargoPuedeActuarComo(CARGO_IDS.AUXILIAR_UATH, CARGO_IDS.ASISTENTE_UATH), true);
  assert.equal(cargoPuedeActuarComo(CARGO_IDS.RESPONSABLE_UATH, CARGO_IDS.ASISTENTE_UATH), false);
});

test("Usuarios UATH y Distributivo: visibles para Administrador y Responsable, los únicos que el backend admite", async () => {
  const menu = await readFile(new URL("../src/shared/components/Layout/Sidebar.jsx", import.meta.url), "utf8");
  assert.match(menu, /administraUath = esAdmin \|\| esResponsableUATH;/);
  for (const ruta of ["/AdjuntarDistributivo", "/GestionUsuarios"]) {
    assert.match(menu, new RegExp(`\\.\\.\\.\\(administraUath\\s*\\? \\[\\s*\\{[^}]*path: "${ruta}"`), ruta);
  }
  assert.equal(new Set(CARGOS_ASIGNABLES.map(([clave]) => clave)).size, 7);
});
