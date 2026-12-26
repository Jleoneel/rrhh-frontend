// Cada persona abre solo las páginas de su menú; las demás la devuelven a su pantalla.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { puedeVerRuta, rutaInicial, rutaParaCategoria } from "../src/shared/auth/accesoRutas.js";
import { CARGO_IDS } from "../src/shared/auth/roles.js";

const leer = (r) => readFile(new URL(`../src/${r}`, import.meta.url), "utf8");
const f = (x) => ({ tipo_usuario: "FIRMANTE", es_admin: false, es_jefe: false, es_gerente: false, es_jefe_area: false, firma_acciones: false, ...x });
const PERSONAS = {
  servidor: { tipo_usuario: "SERVIDOR" },
  jefe: f({ es_jefe_area: true, es_jefe: true }),
  jefeSinUnidad: f({ es_jefe_area: true }),
  jefeQueFirma: f({ es_jefe_area: true, es_jefe: true, firma_acciones: true }),
  gerente: f({ es_gerente: true, es_jefe: true }),
  asistente: f({ cargo_id: CARGO_IDS.ASISTENTE_UATH }),
  responsable: f({ cargo_id: CARGO_IDS.RESPONSABLE_UATH }),
  admin: f({ es_admin: true }),
  otroConUnidad: f({ es_jefe: true }),
  otro: f({}),
};
const PROPIAS = ["/permisos/mis-permisos-jefe", "/permisos/mis-vacaciones", "/servidor/acciones", "/permisos/mi-certificado"];
const GESTION = ["/permisos/gestion", "/permisos/jefes", "/permisos/reporte"];
const BANDEJAS = ["/permisos/bandeja", "/permisos/bandeja-vacaciones"];
const CRONO = "/permisos/cronograma-vacaciones";
const BIOMETRICOS = ["panel", "asistencia", "marcaciones", "mapeo", "dispositivos", "horario"].map((r) => `/biometricos/${r}`);
const PANEL = ["/dashboard", "/acciones"];
const ESPERADO = {
  servidor: ["/servidor/permisos", "/servidor/vacaciones", "/servidor/acciones", "/permisos/mi-certificado"],
  jefe: [...PROPIAS, ...BANDEJAS, CRONO],
  jefeSinUnidad: [...PROPIAS, ...BANDEJAS],
  jefeQueFirma: [...PROPIAS, ...BANDEJAS, CRONO, "/acciones"],
  gerente: [...PROPIAS, ...BANDEJAS, CRONO, ...PANEL],
  asistente: [...PROPIAS, ...BIOMETRICOS, ...GESTION, CRONO, ...PANEL, "/permisos/reporte-vacaciones"],
  responsable: [...PROPIAS, ...BIOMETRICOS, ...GESTION, CRONO, ...PANEL, "/permisos/reporte-vacaciones", "/permisos/bandeja-vacaciones", "/GestionUsuarios", "/AdjuntarDistributivo"],
  otroConUnidad: [...PROPIAS, ...BANDEJAS, CRONO, ...PANEL, "/permisos/reporte-vacaciones"],
  otro: [...PROPIAS, ...PANEL, "/permisos/reporte-vacaciones"],
};

const rutasDeApp = async () =>
  // Sin las que solo redirigen a otra.
  [...(await leer("App.jsx")).matchAll(/path="(\/[^"]+)"(?! element=\{<Navigate)/g)].map((m) => m[1]).filter((r) => r !== "/login");

test("cada persona abre exactamente sus páginas", async () => {
  const rutas = await rutasDeApp();
  ESPERADO.admin = rutas.filter((r) => !["/servidor/permisos", "/servidor/vacaciones"].includes(r));
  for (const [quien, user] of Object.entries(PERSONAS)) {
    assert.deepEqual(rutas.filter((r) => puedeVerRuta(user, r)).sort(), [...ESPERADO[quien]].sort(), quien);
  }
});

test("toda página del menú existe y alguien puede abrirla", async () => {
  const rutas = await rutasDeApp();
  const menu = [...(await leer("shared/components/Layout/Sidebar.jsx")).matchAll(/path: "([^"]+)"/g)].map((m) => m[1]);
  for (const r of rutas) assert.ok(menu.includes(r), `${r} no está en el menú`);
  for (const r of menu) assert.ok(rutas.includes(r), `${r} no existe`);
  for (const r of rutas) assert.ok(Object.values(PERSONAS).some((u) => puedeVerRuta(u, r)), r);
});

test("la pantalla de inicio siempre se puede abrir (si no, la redirección no terminaría)", () => {
  for (const [quien, user] of Object.entries(PERSONAS)) assert.equal(puedeVerRuta(user, rutaInicial(user)), true, quien);
  assert.equal(rutaInicial(PERSONAS.jefe), "/permisos/bandeja");
});

test("mayúsculas, barra final y rutas desconocidas no saltan la regla", () => {
  for (const r of ["/permisos/gestion/", "/PERMISOS/Gestion", "/auditoria//", "/otra", "/constructor", ""]) {
    assert.equal(puedeVerRuta(PERSONAS.jefe, r), false, r);
  }
  assert.equal(puedeVerRuta(PERSONAS.admin, "/Permisos/GESTION/"), true);
  assert.equal(puedeVerRuta(null, "/dashboard"), false);
});

test("una notificación lleva a una página que la persona puede abrir", () => {
  for (const [quien, user] of Object.entries(PERSONAS)) {
    for (const c of ["RECEPCION", "PERMISO", "VACACION", "CRONOGRAMA"]) {
      assert.equal(puedeVerRuta(user, rutaParaCategoria(c, user) ?? ""), true, `${quien} ${c}`);
    }
  }
  assert.equal(rutaParaCategoria("PERMISO", PERSONAS.jefe), "/permisos/bandeja");
  assert.equal(rutaParaCategoria("PERMISO", PERSONAS.servidor), "/servidor/permisos");
  assert.equal(rutaParaCategoria("FIRMA", PERSONAS.jefe), null);
  assert.equal(rutaParaCategoria("FIRMA", PERSONAS.jefeQueFirma), "/acciones");
});
