// 01B.4B · corrección de aceptación — Pruebas funcionales del cliente para
// B-01 (notificaciones de firma en tiempo real) y B-02 (Gestión de Jefes por
// cargo). Lógica real del cliente (los módulos que usan useNotificaciones.js
// y GestionJefes.jsx) contra un backend SIMULADO en memoria que reproduce las
// respuestas comprobadas por la regresión del backend
// (notificaciones-firma-flujo y recursos-notificaciones). Datos ficticios; sin
// red, sin backend real, sin archivos de entorno.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  CLAVE_SSE,
  agregarNotificacion,
  quitarNotificacion,
  rutaMarcarLeida,
  marcarLeidaEnServidor,
  crearCampana,
  rutasMarcarTodas,
  claveLectura,
} from "../src/features/notificaciones/estadoNotificaciones.js";
import { cargarGestionJefes, RUTAS_GESTION_JEFES } from "../src/features/permisos/cargaGestionJefes.js";

/** Fila tal como la devuelve el backend (sin el cargo destinatario interno). */
const fila = (n) => {
  const f = { ...n, leida: false };
  delete f.cargo;
  return f;
};
const errorHttp = (status, data = { message: "x" }) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });

// ── B-01 ────────────────────────────────────────────────────────────────
// Backend de notificaciones de firma simulado: notificaciones por cargo y
// lecturas POR PERSONA (P4-06); ajena o inexistente → 404 (P4-05).
class BackendFirmas {
  constructor() {
    this.notificaciones = []; // { id, cargo, accion_id, orden, rol_firma, codigo_elaboracion, creada_en }
    this.lecturas = new Set(); // `${id}|${persona}`
    this.patches = [];
  }
  publicar(n) {
    this.notificaciones.push(n);
    // Mismo contenido que el aviso SSE real: la fila persistida + tipo/mensaje.
    return { ...fila(n), tipo: "NUEVA_FIRMA", mensaje: "Tienes una nueva acción de personal pendiente de firma" };
  }
  api(persona, cargo) {
    return {
      get: async (ruta) => {
        assert.equal(ruta, "/firma-notificaciones");
        return {
          data: this.notificaciones
            .filter((n) => n.cargo === cargo && !this.lecturas.has(`${n.id}|${persona}`))
            .map(fila),
        };
      },
      patch: async (ruta) => {
        this.patches.push({ persona, ruta });
        const m = ruta.match(/^\/firma-notificaciones\/([^/]+)\/leer$/);
        const n = m && this.notificaciones.find((x) => x.id === m[1] && x.cargo === cargo);
        if (!n) throw errorHttp(404, { message: "Notificación no encontrada" });
        this.lecturas.add(`${n.id}|${persona}`);
        return { data: { ok: true } };
      },
    };
  }
}

/** Campana de una persona: estado local + recarga desde el backend. */
async function campana(backend, persona, cargo) {
  const api = backend.api(persona, cargo);
  const recargar = async () => (await api.get("/firma-notificaciones")).data.map((n) => ({ ...n, categoria: "FIRMA" }));
  return { api, estado: await recargar(), recargar };
}

const N = (id, orden, rol) => ({
  id: `00000000-0000-4000-8000-0000000${id}`,
  cargo: "CARGO-ASIS-FICTICIO",
  accion_id: "00000000-0000-4000-8000-000000000ac1",
  orden,
  rol_firma: rol,
  codigo_elaboracion: "AP-FICTICIA-001",
  creada_en: `2026-12-16T10:0${orden}:00.000Z`,
});

describe("B-01 — notificaciones de firma en tiempo real (cliente)", () => {
  test("la clave de las notificaciones de FIRMA es su id persistido", () => {
    assert.equal(CLAVE_SSE.FIRMA, "id");
  });

  test("aviso SSE → se presenta con paso, rol y código; se marca con SU id; tras recargar no reaparece; el otro titular la conserva", async () => {
    const b = new BackendFirmas();
    let ana = await campana(b, "ANA-FICTICIA", "CARGO-ASIS-FICTICIO");
    const beto = await campana(b, "BETO-FICTICIO", "CARGO-ASIS-FICTICIO");

    const aviso = b.publicar(N("00a01", 2, "REVISA"));
    ana.estado = agregarNotificacion(ana.estado, "FIRMA", aviso);
    beto.estado = agregarNotificacion(beto.estado, "FIRMA", aviso);
    assert.equal(ana.estado.length, 1);
    const n = ana.estado[0];
    // Datos de presentación (notificacionDisplay.jsx: «Paso {orden}: {rol_firma}», código).
    assert.equal(n.categoria, "FIRMA");
    assert.equal(n.orden, 2);
    assert.equal(n.rol_firma, "REVISA");
    assert.equal(n.codigo_elaboracion, "AP-FICTICIA-001");

    assert.equal(await marcarLeidaEnServidor(ana.api, n), "marcada");
    assert.deepEqual(b.patches, [{ persona: "ANA-FICTICIA", ruta: `/firma-notificaciones/${aviso.id}/leer` }]);
    ana.estado = quitarNotificacion(ana.estado, n);
    assert.deepEqual(ana.estado, []);

    // Recarga: persistente para Ana; Beto (mismo cargo) la sigue teniendo.
    assert.deepEqual(await ana.recargar(), []);
    assert.deepEqual((await beto.recargar()).map((x) => x.id), [aviso.id]);
    assert.equal(beto.estado.length, 1);
  });

  test("dos notificaciones de la MISMA acción (pasos distintos) se muestran y marcan por separado; el mismo aviso repetido no se duplica", async () => {
    const b = new BackendFirmas();
    let ana = await campana(b, "ANA-FICTICIA", "CARGO-ASIS-FICTICIO");
    const a1 = b.publicar(N("00a01", 2, "REVISA"));
    const a2 = b.publicar(N("00a02", 3, "REGISTRA_CONTROLA"));
    ana.estado = agregarNotificacion(ana.estado, "FIRMA", a1);
    ana.estado = agregarNotificacion(ana.estado, "FIRMA", a2);
    ana.estado = agregarNotificacion(ana.estado, "FIRMA", a1); // reconexión: mismo aviso
    assert.deepEqual(ana.estado.map((x) => x.id), [a2.id, a1.id]);

    assert.equal(await marcarLeidaEnServidor(ana.api, ana.estado[1]), "marcada");
    ana.estado = quitarNotificacion(ana.estado, ana.estado[1]);
    assert.deepEqual(ana.estado.map((x) => x.id), [a2.id]);
    assert.deepEqual((await ana.recargar()).map((x) => x.id), [a2.id], "tras recargar: solo la no leída");
  });

  test("la carga inicial y el aviso posterior de la misma notificación no la duplican", async () => {
    const b = new BackendFirmas();
    const aviso = b.publicar(N("00a01", 2, "REVISA"));
    const ana = await campana(b, "ANA-FICTICIA", "CARGO-ASIS-FICTICIO");
    assert.equal(agregarNotificacion(ana.estado, "FIRMA", aviso).length, 1);
  });

  test("404 (ajena o ya inexistente) → se retira; error de red o 500 → se conserva para reintentar", async () => {
    const b = new BackendFirmas();
    const otroCargo = b.api("CARLA-FICTICIA", "OTRO-CARGO-FICTICIO");
    const aviso = { ...b.publicar(N("00a01", 2, "REVISA")), categoria: "FIRMA" };
    assert.equal(await marcarLeidaEnServidor(otroCargo, aviso), "retirada");
    const caido = { patch: async () => { throw errorHttp(500); } };
    assert.equal(await marcarLeidaEnServidor(caido, aviso), "error");
    const sinRed = { patch: async () => { throw new Error("Network Error"); } };
    assert.equal(await marcarLeidaEnServidor(sinRed, aviso), "error");
    assert.equal(b.lecturas.size, 0, "ninguna lectura registrada");
  });

  test("rutas de marcado por categoría (sin cambios para recepción y permisos)", () => {
    assert.equal(rutaMarcarLeida({ categoria: "FIRMA", id: "u1" }), "/firma-notificaciones/u1/leer");
    assert.equal(rutaMarcarLeida({ categoria: "RECEPCION", id: 7 }), "/recepcion-notificaciones/7/leer");
    assert.equal(rutaMarcarLeida({ categoria: "PERMISO", id: 8 }), "/permisos/notificaciones/8/leer");
    assert.equal(rutaMarcarLeida({ categoria: "VACACION", id: 9 }), "/permisos/notificaciones/9/leer");
  });

  test("permisos y recepción conservan su clave de deduplicación", () => {
    let e = agregarNotificacion([], "PERMISO", { solicitud_id: 5, tipo: "NUEVA_SOLICITUD" });
    e = agregarNotificacion(e, "PERMISO", { solicitud_id: 5, tipo: "NUEVA_SOLICITUD" });
    e = agregarNotificacion(e, "RECEPCION", { accion_id: "a" });
    e = agregarNotificacion(e, "RECEPCION", { accion_id: "a" });
    assert.equal(e.length, 2);
  });
});

// ── B-02 ────────────────────────────────────────────────────────────────
// Backend simulado con las respuestas por cargo comprobadas en la regresión
// del backend (recursos-notificaciones, «B-02»).
const DATOS = {
  [RUTAS_GESTION_JEFES.jefes(false)]: [{ id: "u1", unidad_organica: "UNIDAD FICTICIA", jefe_id: null }],
  [RUTAS_GESTION_JEFES.jefes(true)]: [{ id: "u1", unidad_organica: "UNIDAD FICTICIA", jefe_id: null }, { id: "u2", unidad_organica: "UNIDAD FICTICIA INACTIVA", jefe_id: null }],
  [RUTAS_GESTION_JEFES.firmantes]: [{ id: "f1", nombre: "FIRMANTE FICTICIO", cargo_nombre: "CARGO FICTICIO" }],
  [RUTAS_GESTION_JEFES.duplicados]: [],
};
// 01B.4A (A-05): la carga ya no pide la lista de cuentas de servidor.
const RESERVADAS = new Set([RUTAS_GESTION_JEFES.firmantes]);
function apiPorCargo(cargo, fallos = {}) {
  const pedidas = [];
  return {
    pedidas,
    get: async (ruta) => {
      pedidas.push(ruta);
      if (fallos[ruta]) throw fallos[ruta]();
      if (cargo === "SERVIDOR") throw errorHttp(403);
      if (cargo === "ASIS" && RESERVADAS.has(ruta)) throw errorHttp(403, { message: "No autorizado" });
      if (!(ruta in DATOS)) throw errorHttp(404);
      return { data: DATOS[ruta] };
    },
  };
}

describe("B-02 — Gestión de Jefes según las atribuciones del cargo (cliente)", () => {
  test("ASIS: la pantalla carga (unidades y duplicados) sin las funciones reservadas", async () => {
    const api = apiPorCargo("ASIS");
    const d = await cargarGestionJefes(api);
    assert.deepEqual(d.unidades, DATOS[RUTAS_GESTION_JEFES.jefes(false)]);
    assert.deepEqual(d.duplicados, []);
    assert.deepEqual(d.firmantes, []);
    assert.deepEqual(d.capacidades, { asignarJefaturas: false });
    assert.equal(api.pedidas.length, 3, "no hace peticiones adicionales");
    assert.ok(!api.pedidas.some((r) => r.includes("usuarios-servidor")), "01B.4A: sin lista de cuentas");
  });

  test("ADM/RESP: carga todo y habilita asignar jefaturas, sin pedir la lista de cuentas (01B.4A)", async () => {
    const api = apiPorCargo("RESP");
    const d = await cargarGestionJefes(api, { mostrarTodas: true });
    assert.equal(d.unidades.length, 2, "?todas=true");
    assert.equal(d.firmantes.length, 1);
    assert.deepEqual(d.capacidades, { asignarJefaturas: true });
    assert.ok(!api.pedidas.some((r) => r.includes("usuarios-servidor")));
  });

  test("errores reales NO se ocultan: 500 o red en una lista reservada, 403 en la carga obligatoria, y un cargo sin acceso (servidor)", async () => {
    await assert.rejects(
      cargarGestionJefes(apiPorCargo("RESP", { [RUTAS_GESTION_JEFES.firmantes]: () => errorHttp(500) })),
      (e) => e.response.status === 500,
    );
    await assert.rejects(
      cargarGestionJefes(apiPorCargo("ASIS", { [RUTAS_GESTION_JEFES.firmantes]: () => new Error("Network Error") })),
      /Network Error/,
    );
    await assert.rejects(
      cargarGestionJefes(apiPorCargo("ASIS", { [RUTAS_GESTION_JEFES.jefes(false)]: () => errorHttp(403) })),
      (e) => e.response.status === 403,
    );
    await assert.rejects(
      cargarGestionJefes(apiPorCargo("ASIS", { [RUTAS_GESTION_JEFES.duplicados]: () => errorHttp(500) })),
      (e) => e.response.status === 500,
    );
    await assert.rejects(cargarGestionJefes(apiPorCargo("SERVIDOR")), (e) => e.response.status === 403);
  });

  test("las rutas de carga coinciden con las comprobadas en la regresión del backend", () => {
    assert.deepEqual(
      [RUTAS_GESTION_JEFES.jefes(false), RUTAS_GESTION_JEFES.duplicados, RUTAS_GESTION_JEFES.firmantes],
      ["/permisos/jefes", "/permisos/unidades-posibles-duplicados", "/permisos/firmantes-disponibles"],
    );
  });
});

// ── B-01.1 ──────────────────────────────────────────────────────────────
// Carga inicial frente a avisos y lecturas concurrentes, con el ORDEN de las
// respuestas controlado por la prueba (determinista). Backend simulado con
// lectura individual por persona: cada GET toma su instantánea al enviarse
// (cuando el servidor lo procesa) y se entrega cuando la prueba lo libera.

const CARGO = "CARGO-ASIS-FICTICIO";
const NF = (n, orden) => ({ ...N(`00b0${n}`, orden, orden === 2 ? "REVISA" : "REGISTRA_CONTROLA"), cargo: CARGO });

function diferido() {
  let resolver, rechazar;
  const promesa = new Promise((res, rej) => { resolver = res; rechazar = rej; });
  return { promesa, resolver, rechazar };
}
const tic = () => new Promise((r) => setTimeout(r, 0));

class BackendCampana extends BackendFirmas {
  /** GET de firmas: instantánea al enviar; entrega diferida. */
  getFirmas(persona) {
    const d = diferido();
    const thunk = () => {
      const snap = this.notificaciones
        .filter((n) => n.cargo === CARGO && !this.lecturas.has(`${n.id}|${persona}`))
        .map((n) => ({ ...fila(n), categoria: "FIRMA" }));
      return d.promesa.then(() => snap);
    };
    return { thunk, liberar: () => d.resolver(), fallar: (e) => d.rechazar(e) };
  }
  /** Otra petición de la carga (p. ej. permisos), con su propio retardo. */
  otra(datos = []) {
    const d = diferido();
    return { thunk: () => d.promesa.then(() => datos), liberar: () => d.resolver(), fallar: (e) => d.rechazar(e) };
  }
  apiDe(persona, { patchDiferido = null } = {}) {
    const base = this.api(persona, CARGO);
    return {
      ...base,
      patch: async (ruta) => {
        if (ruta === "/firma-notificaciones/leer-todas") {
          for (const n of this.notificaciones) if (n.cargo === CARGO) this.lecturas.add(`${n.id}|${persona}`);
          if (patchDiferido) await patchDiferido.promesa;
          return { data: { ok: true } };
        }
        return base.patch(ruta);
      },
    };
  }
}

function campanaDe(b, persona, opciones) {
  const emitidas = [];
  const c = crearCampana({ api: b.apiDe(persona, opciones), alCambiar: (l) => emitidas.push(l), alError: () => {} });
  return { c, emitidas, ids: () => c.lista().map((n) => n.id) };
}

describe("B-01.1 — carga inicial y eventos concurrentes (campana)", () => {
  test("lista ANTES del evento: la firma respondió sin el aviso, otra petición tarda; el aviso SSE recibido entre tanto se conserva", async () => {
    const b = new BackendCampana();
    const ana = campanaDe(b, "ANA-FICTICIA");
    const firmas = b.getFirmas("ANA-FICTICIA");
    const permisos = b.otra([]);
    const carga = ana.c.cargar([firmas.thunk, permisos.thunk]);
    firmas.liberar(); // su instantánea es anterior al aviso
    await tic();
    const a1 = b.publicar(NF(1, 2));
    ana.c.recibirAviso("FIRMA", a1);
    assert.deepEqual(ana.ids(), [a1.id]);
    permisos.liberar();
    assert.equal(await carga, "cargada");
    assert.deepEqual(ana.ids(), [a1.id], "la respuesta anterior no sustituye al aviso");
    assert.deepEqual(ana.emitidas.at(-1).map((n) => n.id), [a1.id], "React recibe el mismo estado");
  });

  test("evento ANTES de terminar la lista, y la lista también lo trae: una sola vez", async () => {
    const b = new BackendCampana();
    const ana = campanaDe(b, "ANA-FICTICIA");
    const a1 = b.publicar(NF(1, 2));
    const firmas = b.getFirmas("ANA-FICTICIA");
    const carga = ana.c.cargar([firmas.thunk]);
    ana.c.recibirAviso("FIRMA", a1);
    firmas.liberar();
    await carga;
    assert.deepEqual(ana.ids(), [a1.id]);
  });

  test("respuesta OBSOLETA: lo marcado (y confirmado) durante la carga no reaparece; el otro titular la conserva", async () => {
    const b = new BackendCampana();
    const a1 = b.publicar(NF(1, 2));
    const ana = campanaDe(b, "ANA-FICTICIA");
    const firmas = b.getFirmas("ANA-FICTICIA");
    const carga = ana.c.cargar([firmas.thunk]); // instantánea con A1 sin leer
    ana.c.recibirAviso("FIRMA", a1);
    assert.equal(await ana.c.marcarLeida(ana.c.lista()[0]), "marcada");
    firmas.liberar(); // llega la respuesta antigua, que aún trae A1
    await carga;
    assert.deepEqual(ana.ids(), [], "no vuelve a mostrarse una lectura confirmada");
    const beto = campanaDe(b, "BETO-FICTICIO");
    const fb = b.getFirmas("BETO-FICTICIO");
    const cb = beto.c.cargar([fb.thunk]);
    fb.liberar();
    await cb;
    assert.deepEqual(beto.ids(), [a1.id], "lectura individual (P4-06)");
  });

  test("lectura NO confirmada (500) durante la carga: sigue visible y se puede reintentar", async () => {
    const b = new BackendCampana();
    const a1 = b.publicar(NF(1, 2));
    // Misma campana, con un backend que falla al marcar (500).
    const ana = crearCampana({ api: { patch: async () => { throw errorHttp(500); } } });
    const firmas = b.getFirmas("ANA-FICTICIA");
    const carga = ana.cargar([firmas.thunk]); // instantánea con A1 sin leer
    ana.recibirAviso("FIRMA", a1);
    assert.equal(await ana.marcarLeida(ana.lista()[0]), "error");
    assert.deepEqual(ana.lista().map((n) => n.id), [a1.id], "se conserva");
    firmas.liberar();
    assert.equal(await carga, "cargada");
    assert.deepEqual(ana.lista().map((n) => n.id), [a1.id], "sigue visible tras la carga, una sola vez");
  });

  test("dos avisos de una acción durante la carga + marcado individual + recarga, con dos titulares", async () => {
    const b = new BackendCampana();
    const ana = campanaDe(b, "ANA-FICTICIA");
    const firmas = b.getFirmas("ANA-FICTICIA");
    const carga = ana.c.cargar([firmas.thunk]); // instantánea vacía
    const a1 = b.publicar(NF(1, 2));
    const a2 = b.publicar(NF(2, 3));
    ana.c.recibirAviso("FIRMA", a1);
    ana.c.recibirAviso("FIRMA", a2);
    ana.c.recibirAviso("FIRMA", a1); // reconexión: repetido
    firmas.liberar();
    await carga;
    assert.deepEqual(ana.ids(), [a2.id, a1.id], "ambas, sin duplicar");
    assert.equal(await ana.c.marcarLeida(ana.c.lista().find((n) => n.id === a1.id)), "marcada");
    assert.deepEqual(ana.ids(), [a2.id]);
    // Recarga (nueva carga completa).
    const r = b.getFirmas("ANA-FICTICIA");
    const cr = ana.c.cargar([r.thunk]);
    r.liberar();
    await cr;
    assert.deepEqual(ana.ids(), [a2.id], "persistente tras recargar");
    const beto = campanaDe(b, "BETO-FICTICIO");
    const fb = b.getFirmas("BETO-FICTICIO");
    const cb = beto.c.cargar([fb.thunk]);
    fb.liberar();
    await cb;
    assert.deepEqual(beto.ids().sort(), [a1.id, a2.id].sort(), "el otro titular conserva ambas");
  });

  test("carga SUSTITUIDA por otra posterior: la antigua se descarta aunque responda después", async () => {
    const b = new BackendCampana();
    const ana = campanaDe(b, "ANA-FICTICIA");
    const vieja = b.otra([{ ...fila(NF(9, 2)), categoria: "FIRMA" }]);
    const c1 = ana.c.cargar([vieja.thunk]);
    const a1 = b.publicar(NF(1, 2));
    const nueva = b.getFirmas("ANA-FICTICIA");
    const c2 = ana.c.cargar([nueva.thunk]);
    nueva.liberar();
    assert.equal(await c2, "cargada");
    vieja.liberar();
    assert.equal(await c1, "obsoleta");
    assert.deepEqual(ana.ids(), [a1.id]);
  });

  test("«leer todas» durante la carga: retira lo mostrado, conserva el aviso posterior y descarta la respuesta pendiente (recarga)", async () => {
    const b = new BackendCampana();
    const a1 = b.publicar(NF(1, 2));
    const patch = diferido();
    const ana = campanaDe(b, "ANA-FICTICIA", { patchDiferido: patch });
    const pendientes = [];
    const thunk = () => { const g = b.getFirmas("ANA-FICTICIA"); pendientes.push(g); return g.thunk(); };
    const carga = ana.c.cargar([thunk]); // instantánea con A1
    ana.c.recibirAviso("FIRMA", a1);
    const todas = ana.c.marcarTodasLeidas(rutasMarcarTodas(ana.c.lista(), { esFirmante: true, esServidor: false }));
    await tic(); // el backend ya marcó todo lo existente (A1)
    const a2 = b.publicar(NF(2, 3));
    ana.c.recibirAviso("FIRMA", a2); // llega mientras el PATCH responde
    patch.resolver();
    await tic();
    pendientes[1]?.liberar(); // recarga posterior a «leer todas»
    await todas;
    assert.deepEqual(ana.ids(), [a2.id], "solo el aviso posterior");
    pendientes[0].liberar(); // la respuesta antigua (con A1) llega al final
    assert.equal(await carga, "obsoleta");
    assert.deepEqual(ana.ids(), [a2.id]);
    assert.equal(pendientes.length, 2, "se volvió a cargar");
  });

  test("«leer todas» SIN carga pendiente: el aviso recibido mientras responde el PATCH se conserva (antes se vaciaba todo)", async () => {
    const b = new BackendCampana();
    const a1 = b.publicar(NF(1, 2));
    const patch = diferido();
    const ana = campanaDe(b, "ANA-FICTICIA", { patchDiferido: patch });
    const firmas = b.getFirmas("ANA-FICTICIA");
    const carga = ana.c.cargar([firmas.thunk]);
    firmas.liberar();
    await carga;
    assert.deepEqual(ana.ids(), [a1.id]);
    const todas = ana.c.marcarTodasLeidas(rutasMarcarTodas(ana.c.lista(), { esFirmante: true, esServidor: false }));
    await tic();
    const a2 = b.publicar(NF(2, 3));
    ana.c.recibirAviso("FIRMA", a2);
    patch.resolver();
    assert.equal(await todas, "marcadas");
    assert.deepEqual(ana.ids(), [a2.id], "solo se retira lo mostrado al pulsar");
    ana.c.recibirAviso("FIRMA", a1); // repetición tardía de A1 por reconexión
    assert.deepEqual(ana.ids(), [a2.id], "una lectura confirmada no reaparece");
  });

  test("error de la carga: se conservan los avisos recibidos", async () => {
    const b = new BackendCampana();
    const ana = campanaDe(b, "ANA-FICTICIA");
    const firmas = b.getFirmas("ANA-FICTICIA");
    const carga = ana.c.cargar([firmas.thunk]);
    const a1 = b.publicar(NF(1, 2));
    ana.c.recibirAviso("FIRMA", a1);
    firmas.fallar(errorHttp(500));
    assert.equal(await carga, "error");
    assert.deepEqual(ana.ids(), [a1.id]);
  });

  test("carga cancelada (desmontaje o cambio de usuario): su respuesta no se publica; los avisos siguen funcionando", async () => {
    const b = new BackendCampana();
    const ana = campanaDe(b, "ANA-FICTICIA");
    const vieja = b.otra([{ ...fila(NF(9, 2)), categoria: "FIRMA" }]);
    const c1 = ana.c.cargar([vieja.thunk]);
    ana.c.cancelarCarga();
    const a1 = b.publicar(NF(1, 2));
    ana.c.recibirAviso("FIRMA", a1);
    vieja.liberar();
    assert.equal(await c1, "obsoleta");
    assert.deepEqual(ana.ids(), [a1.id]);
  });

  test("clave de lectura por id persistido; rutas de «leer todas» sin cambio de criterio", () => {
    assert.equal(claveLectura({ categoria: "FIRMA", id: "x" }), "FIRMA#x");
    assert.equal(claveLectura({ categoria: "PERMISO", solicitud_id: 3 }), null);
    assert.deepEqual(rutasMarcarTodas([{ categoria: "FIRMA" }, { categoria: "RECEPCION" }], { esFirmante: true, esServidor: false }),
      ["/firma-notificaciones/leer-todas", "/recepcion-notificaciones/leer-todas"]);
    assert.deepEqual(rutasMarcarTodas([{ categoria: "CRONOGRAMA" }, { categoria: "PERMISO" }], { esFirmante: false, esServidor: true }),
      ["/permisos/notificaciones/leer-todas-servidor"]);
  });
});

// El hook de React no se ejecuta aquí (el proyecto no tiene entorno de
// renderizado). Contrato estático: toda escritura del estado de la campana
// pasa por crearCampana, así que las pruebas anteriores cubren su lógica.
describe("B-01.1 — useNotificaciones delega en la campana (contrato estático)", () => {
  test("sin escrituras directas del estado; carga, avisos y lecturas por la campana", async () => {
    const { readFile } = await import("node:fs/promises");
    const fuente = await readFile(new URL("../src/features/notificaciones/hooks/useNotificaciones.js", import.meta.url), "utf8");
    const codigo = fuente.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.equal((codigo.match(/setNotificaciones/g) || []).length, 2, "solo la declaración y alCambiar");
    assert.match(codigo, /alCambiar:\s*setNotificaciones/);
    assert.doesNotMatch(codigo, /Promise\.all/, "la carga la gobierna la campana");
    assert.match(codigo, /campana\.cargar\(promesas\)/);
    assert.match(codigo, /return \(\) => campana\.cancelarCarga\(\)/);
    // UNA sola conexión SSE por sesión (antes 4: así se evita agotar el
    // límite de 6 conexiones por origen del navegador con varias pestañas);
    // el backend le pone a cada aviso su categoría y el cliente la reenvía
    // tal cual a la campana.
    const suscripciones = codigo.match(/suscribirSse\("[^"]+",[\s\S]+?\}\);/g) || [];
    assert.equal(suscripciones.length, 1);
    for (const s of suscripciones) assert.match(s, /campana\.recibirAviso\(/, s);
    assert.match(codigo, /campana\.marcarLeida\(notif\)/);
    assert.match(codigo, /campana\.marcarTodasLeidas\(/);
  });
});
