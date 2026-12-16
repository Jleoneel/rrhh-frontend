// 01B.4A — Dominio 1 (A-05): buscador del traslado en Gestión de Jefes.
// Lógica real del cliente (busquedaTraslado.js, cargaGestionJefes.js) contra
// un backend SIMULADO que reproduce las respuestas comprobadas por la
// regresión del backend (test/auth/regresion/traslados.test.js). Temporizador
// controlado por la prueba (determinista). Datos ficticios.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  RUTA_BUSQUEDA_TRASLADO,
  MIN_BUSQUEDA_TRASLADO,
  crearBuscadorTraslado,
  opcionesTraslado,
  cuerpoTraslado,
  esTrasladoDesactualizado,
  CODIGO_TRASLADO_DESACTUALIZADO,
} from "../src/features/permisos/busquedaTraslado.js";
import { cargarGestionJefes } from "../src/features/permisos/cargaGestionJefes.js";

const errorHttp = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data: { message: "x" } } });
const FILAS = [
  { servidor_id: "s1", nombres: "SERVIDOR FICTICIO UNO", cedula: "9977700001", unidad_actual_id: "u1", unidad_actual_nombre: "UNIDAD FICTICIA A" },
  { servidor_id: "s2", nombres: "SERVIDOR FICTICIO DOS", cedula: "9977700002", unidad_actual_id: "u2", unidad_actual_nombre: null },
];

/** Reloj manual: los temporizadores se disparan cuando la prueba lo decide. */
function reloj() {
  const pendientes = new Map();
  let n = 0;
  return {
    programar: (fn) => { const id = ++n; pendientes.set(id, fn); return id; },
    cancelar: (id) => pendientes.delete(id),
    async avanzar() {
      const fns = [...pendientes.values()];
      pendientes.clear();
      await Promise.all(fns.map((f) => f()));
    },
    pendientes: () => pendientes.size,
  };
}
function diferido() {
  let resolver, rechazar;
  const promesa = new Promise((res, rej) => { resolver = res; rechazar = rej; });
  return { promesa, resolver, rechazar };
}
function buscadorCon(post) {
  const r = reloj();
  const estados = [];
  const pedidas = [];
  const api = { post: async (ruta, cuerpo) => { pedidas.push({ ruta, cuerpo }); return post(ruta, cuerpo); } };
  const b = crearBuscadorTraslado({ api, alCambiar: (e) => estados.push(e), programar: r.programar, cancelar: r.cancelar });
  return { b, r, estados, pedidas, ultimo: () => estados.at(-1) };
}

describe("01B.4A — buscador del traslado (cliente)", () => {
  test("menos de 5 caracteres (sin contar espacios): sin petición y sin resultados", async () => {
    const { b, r, pedidas, ultimo } = buscadorCon(async () => ({ data: FILAS }));
    for (const t of ["", "abcd", "   abc   ", null]) {
      b.buscar(t);
      assert.deepEqual(ultimo(), { estado: "inactivo", opciones: [] });
    }
    await r.avanzar();
    assert.equal(pedidas.length, 0);
    assert.equal(MIN_BUSQUEDA_TRASLADO, 5);
  });

  test("busca en el SERVIDOR por POST con el texto en el cuerpo (no en la URL) y la unidad destino; opciones con cédula y unidad actual", async () => {
    const { b, r, pedidas, ultimo } = buscadorCon(async () => ({ data: FILAS }));
    b.buscar("  servidor ficticio  ", "u9");
    assert.equal(ultimo().estado, "buscando");
    await r.avanzar();
    assert.deepEqual(pedidas, [{ ruta: RUTA_BUSQUEDA_TRASLADO, cuerpo: { q: "servidor ficticio", unidad_destino: "u9" } }]);
    assert.ok(!pedidas[0].ruta.includes("?"), "nada en la URL");
    assert.equal(RUTA_BUSQUEDA_TRASLADO, "/permisos/servidores/busqueda-traslado");
    assert.deepEqual(ultimo(), {
      estado: "listo",
      opciones: [
        { value: "s1", unidadOrigenId: "u1", label: "SERVIDOR FICTICIO UNO — 9977700001 (actualmente: UNIDAD FICTICIA A)" },
        { value: "s2", unidadOrigenId: "u2", label: "SERVIDOR FICTICIO DOS — 9977700002" },
      ],
    });
  });

  test("espera entre teclas: solo se envía el último texto", async () => {
    const { b, r, pedidas } = buscadorCon(async () => ({ data: [] }));
    for (const t of ["servi", "servid", "servido", "servidor"]) b.buscar(t);
    assert.equal(r.pendientes(), 1);
    await r.avanzar();
    assert.deepEqual(pedidas.map((p) => p.cuerpo.q), ["servidor"]);
  });

  test("respuesta OBSOLETA: la de un texto anterior que llega después no sustituye a la vigente", async () => {
    const respuestas = [diferido(), diferido()];
    let i = 0;
    const { b, r, ultimo } = buscadorCon(() => respuestas[i++].promesa);
    b.buscar("primero");
    await Promise.race([r.avanzar(), Promise.resolve()]);
    b.buscar("segundo");
    const disparo = r.avanzar();
    respuestas[1].resolver({ data: [FILAS[1]] });
    await disparo;
    await new Promise((res) => setTimeout(res, 0));
    assert.deepEqual(ultimo().opciones.map((o) => o.value), ["s2"]);
    respuestas[0].resolver({ data: [FILAS[0]] });
    await new Promise((res) => setTimeout(res, 0));
    assert.deepEqual(ultimo().opciones.map((o) => o.value), ["s2"], "la antigua se descarta");
  });

  test("403 → no disponible para el cargo (y ya no busca); 500 o red → error visible, la función sigue disponible", async () => {
    const prohibido = buscadorCon(async () => { throw errorHttp(403); });
    prohibido.b.buscar("servidor");
    await prohibido.r.avanzar();
    assert.equal(prohibido.ultimo().estado, "no-disponible");
    assert.equal(prohibido.b.disponible(), false);
    prohibido.b.buscar("servidor ficticio");
    await prohibido.r.avanzar();
    assert.equal(prohibido.pedidas.length, 1, "no insiste");
    for (const fallo of [errorHttp(500), new Error("Network Error")]) {
      const x = buscadorCon(async () => { throw fallo; });
      x.b.buscar("servidor");
      await x.r.avanzar();
      assert.equal(x.ultimo().estado, "error");
      assert.equal(x.b.disponible(), true);
    }
  });

  test("reiniciar (cerrar el modal o trasladar) invalida lo pendiente", async () => {
    const d = diferido();
    const { b, r, ultimo } = buscadorCon(() => d.promesa);
    b.buscar("servidor");
    const disparo = r.avanzar();
    b.reiniciar();
    d.resolver({ data: FILAS });
    await disparo;
    assert.deepEqual(ultimo(), { estado: "inactivo", opciones: [] });
  });

  test("opciones sin unidad actual no muestran el paréntesis", () => {
    assert.deepEqual(opcionesTraslado([FILAS[1]]), [{ value: "s2", unidadOrigenId: "u2", label: "SERVIDOR FICTICIO DOS — 9977700002" }]);
  });

  test("la carga de Gestión de Jefes ya no pide la lista de cuentas para ningún cargo", async () => {
    const pedidas = [];
    const api = { get: async (ruta) => { pedidas.push(ruta); return { data: [] }; } };
    await cargarGestionJefes(api);
    assert.ok(pedidas.length > 0);
    assert.ok(pedidas.every((r) => !r.includes("usuarios-servidor")), pedidas.join(", "));
  });

  test("contrato estático: la pantalla usa el buscador del servidor y no guarda nada en el almacenamiento del navegador", async () => {
    const fuente = await readFile(new URL("../src/features/permisos/pages/GestionJefes.jsx", import.meta.url), "utf8");
    const codigo = fuente.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    assert.doesNotMatch(codigo, /usuarios-servidor|todosServidores|listarCuentasServidor/);
    assert.match(codigo, /crearBuscadorTraslado\(/);
    assert.match(codigo, /options=\{busqueda\.opciones\}/);
    assert.match(codigo, /buscador\.buscar\(/);
    for (const archivo of ["../src/features/permisos/pages/GestionJefes.jsx", "../src/features/permisos/busquedaTraslado.js"]) {
      const f = await readFile(new URL(archivo, import.meta.url), "utf8");
      assert.doesNotMatch(f, /localStorage|sessionStorage|indexedDB/, archivo);
    }
  });

  // ── Q-D1-1 (ratificada por el PO, 2026-12-16): concurrencia optimista ──
  test("Q-D1-1: el cuerpo del traslado lleva el servidor y la unidad de origen VISTA en la búsqueda", () => {
    const [op] = opcionesTraslado([FILAS[0]]);
    assert.deepEqual(cuerpoTraslado(op), { servidor_id: "s1", unidad_origen_id: "u1" });
    // Sin opción o sin unidad: el backend lo rechaza (400 TRASLADO_ORIGEN_REQUERIDO), el cliente no inventa un origen.
    assert.deepEqual(cuerpoTraslado(null), { servidor_id: null, unidad_origen_id: null });
    assert.deepEqual(cuerpoTraslado({ value: "s9" }), { servidor_id: "s9", unidad_origen_id: null });
  });

  test("Q-D1-1: solo el 409 TRASLADO_DESACTUALIZADO se reconoce como situación desactualizada", () => {
    const err = (status, codigo) => ({ response: { status, data: { codigo, message: "x" } } });
    assert.equal(CODIGO_TRASLADO_DESACTUALIZADO, "TRASLADO_DESACTUALIZADO");
    assert.equal(esTrasladoDesactualizado(err(409, "TRASLADO_DESACTUALIZADO")), true);
    for (const e of [err(409, "OTRO"), err(400, "TRASLADO_DESACTUALIZADO"), err(400, "TRASLADO_ORIGEN_REQUERIDO"), err(500), {}, null, new Error("red")]) {
      assert.equal(esTrasladoDesactualizado(e), false);
    }
  });

  test("Q-D1-1 contrato estático: la pantalla traslada con cuerpoTraslado(opción elegida) y, si está desactualizado, descarta la selección y reinicia la búsqueda", async () => {
    const fuente = await readFile(new URL("../src/features/permisos/pages/GestionJefes.jsx", import.meta.url), "utf8");
    const codigo = fuente.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.match(codigo, /asignarServidorAUnidad\(unidadParaAsignar\.id, cuerpoTraslado\(servidorSeleccionadoOpcion\)\)/);
    const bloque = codigo.slice(codigo.indexOf("esTrasladoDesactualizado(err)"));
    assert.ok(bloque.length > 0);
    const rama = bloque.slice(0, bloque.indexOf("}"));
    for (const accion of ["setServidorSeleccionado(null)", "setServidorSeleccionadoOpcion(null)", "buscador.reiniciar()"]) {
      assert.ok(rama.includes(accion), accion);
    }
    const servicio = await readFile(new URL("../src/features/permisos/hooks/permisos.uath.service.js", import.meta.url), "utf8");
    assert.match(servicio, /asignarServidorAUnidad = \(unidadId, cuerpo\) =>[\s\S]*?asignar-servidor`, cuerpo\)/);
  });
});
