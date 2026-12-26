// 01B.3 — Validación funcional automatizada del cliente para los flujos de
// sesión (cierre de sesión T3 y reconexión SSE). Solo lógica pura del
// cliente, con un servidor de sesiones SIMULADO en memoria y datos
// ficticios: no hay red, ni backend real, ni archivos de entorno.
//   npm test   (node --test, sin dependencias adicionales)
import { describe, test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import {
  CIERRE,
  cerrarSesion,
  borrarDatosLocales,
  vencimientoDelToken,
  avisoCierreNoConfirmado,
  avisoCierreSoloLocal,
} from "../src/features/auth/cierreSesion.js";
import { crearSuscripcionSse, ESPERA_INICIAL_MS, ESPERA_MAXIMA_MS } from "../src/features/notificaciones/suscripcionSse.js";

// ── Utilidades ficticias ───────────────────────────────────────────────
class Almacen {
  constructor(inicial = {}) {
    this.m = new Map(Object.entries(inicial));
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/** Token con forma JWT y firma ficticia (el cliente nunca la verifica). */
const tokenFicticio = (sid, expSeg) => `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sid, exp: expSeg })}.firma-ficticia`;

/** Servidor de sesiones simulado con la semántica de T3 (revoca SOLO la sesión del token). */
function servidorSimulado() {
  const activas = new Set();
  let modo = "ok"; // ok | red | 503
  return {
    abrir(sid, exp) {
      activas.add(sid);
      return tokenFicticio(sid, exp);
    },
    activa: (sid) => activas.has(sid),
    fallar(m) {
      modo = m;
    },
    async logout(token) {
      if (modo === "red") throw Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" });
      if (modo === "503") throw Object.assign(new Error("503"), { response: { status: 503, data: { codigo: "SESION_NO_VERIFICABLE" } } });
      const { sid } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
      if (!activas.has(sid)) throw Object.assign(new Error("401"), { response: { status: 401, data: { codigo: "SESION_REVOCADA" } } });
      activas.delete(sid);
    },
  };
}

// ── Cierre de sesión (B-01) ────────────────────────────────────────────
describe("cierre de sesión (T3): cierre local ≠ revocación en el servidor", () => {
  const EXP = Math.floor(Date.UTC(2026, 0, 15, 20, 0) / 1000);
  let srv, equipo, otroEquipo, tokenA, tokenB, sesionEquipo;

  beforeEach(() => {
    srv = servidorSimulado();
    tokenA = srv.abrir("sid-a", EXP); // sesión de este equipo
    tokenB = srv.abrir("sid-b", EXP); // otra sesión ficticia del mismo usuario
    equipo = new Almacen({ token: tokenA, user: '{"nombre":"USUARIO FICTICIO"}' });
    sesionEquipo = new Almacen({ p12_warning_shown: "1" });
    otroEquipo = new Almacen({ token: tokenB, user: '{"nombre":"USUARIO FICTICIO"}' });
  });

  const cerrar = () => cerrarSesion({ almacen: equipo, almacenSesion: sesionEquipo, enviar: (t) => srv.logout(t) });

  test("confirmado (204): revoca SOLO esta sesión y borra los datos locales; la otra sesión sigue activa", async () => {
    const r = await cerrar();
    assert.equal(r.resultado, CIERRE.CONFIRMADO);
    assert.equal(srv.activa("sid-a"), false);
    assert.equal(srv.activa("sid-b"), true, "T3: no afecta a otras sesiones");
    assert.equal(equipo.getItem("token"), null);
    assert.equal(equipo.getItem("user"), null);
    assert.equal(sesionEquipo.getItem("p12_warning_shown"), null);
    assert.equal(otroEquipo.getItem("token"), tokenB);
  });

  for (const fallo of ["red", "503"]) {
    test(`no confirmado (${fallo}): NO borra nada local y la sesión sigue activa en el servidor; el reintento usa la MISMA sesión`, async () => {
      srv.fallar(fallo);
      const r = await cerrar();
      assert.equal(r.resultado, CIERRE.NO_CONFIRMADO);
      assert.equal(srv.activa("sid-a"), true, "la sesión sigue válida en el servidor");
      assert.equal(equipo.getItem("token"), tokenA, "se conserva para poder reintentar");
      assert.equal(r.vence.getTime(), EXP * 1000);

      srv.fallar("ok");
      const r2 = await cerrar();
      assert.equal(r2.resultado, CIERRE.CONFIRMADO);
      assert.equal(srv.activa("sid-a"), false, "revocada al reintentar");
      assert.equal(srv.activa("sid-b"), true);
      assert.equal(equipo.getItem("token"), null);
    });
  }

  test("no confirmado → «borrar solo en este equipo»: los datos locales desaparecen pero la sesión sigue válida en el servidor", async () => {
    srv.fallar("red");
    const { resultado, vence } = await cerrar();
    assert.equal(resultado, CIERRE.NO_CONFIRMADO);
    borrarDatosLocales(equipo, sesionEquipo);
    assert.equal(equipo.getItem("token"), null);
    assert.equal(srv.activa("sid-a"), true, "cierre local ≠ revocación");
    const aviso = avisoCierreSoloLocal(vence);
    assert.match(aviso.texto, /NO se cerró en el servidor/);
    assert.match(aviso.texto, /seguirá siendo válida hasta el /);
    assert.match(aviso.texto, /cambia tu contraseña/, "vía efectiva T8");
    assert.match(aviso.texto, /UATH/, "vía efectiva T9");
  });

  test("iniciar otra sesión y cerrarla NO cierra la sesión no confirmada (por eso el aviso no lo sugiere)", async () => {
    srv.fallar("red");
    await cerrar();
    borrarDatosLocales(equipo, sesionEquipo);
    srv.fallar("ok");
    const tokenC = srv.abrir("sid-c", EXP);
    await srv.logout(tokenC);
    assert.equal(srv.activa("sid-a"), true);
    for (const a of [avisoCierreNoConfirmado(new Date(EXP * 1000)), avisoCierreSoloLocal(new Date(EXP * 1000))]) {
      assert.doesNotMatch(a.texto, /vuelve a iniciar y cerrar/i);
      assert.doesNotMatch(a.texto, /Sesión cerrada/i);
    }
  });

  test("ya no válida (401): no hay nada que revocar; se borran los datos locales", async () => {
    await srv.logout(tokenA); // revocada por otra vía
    const r = await cerrar();
    assert.equal(r.resultado, CIERRE.YA_NO_VALIDA);
    assert.equal(equipo.getItem("token"), null);
    assert.equal(srv.activa("sid-b"), true);
  });

  test("aviso de no confirmación: dice que sigue activa y hasta cuándo; tolera un token ilegible", () => {
    assert.match(avisoCierreNoConfirmado(new Date(EXP * 1000)).texto, /sigue activa en el servidor hasta el /);
    assert.equal(vencimientoDelToken("no-es-un-jwt"), null);
    assert.match(avisoCierreNoConfirmado(null).texto, /hasta su vencimiento/);
  });
});

// ── Reconexión SSE ─────────────────────────────────────────────────────
describe("suscripción SSE: reconexión con espera creciente", () => {
  function entorno({ comprobar = async () => {}, voluntario = false } = {}) {
    const fuentes = [];
    const tareas = [];
    const fines = [];
    class FuenteFicticia {
      constructor(url) {
        this.url = url;
        this.cerrada = false;
        this.oyentes = {};
        fuentes.push(this);
      }
      addEventListener(n, f) {
        this.oyentes[n] = f;
      }
      close() {
        this.cerrada = true;
      }
      emitir(n) {
        this.oyentes[n]?.();
      }
    }
    let comprobaciones = 0;
    const temporizador = {
      poner: (f, ms) => {
        const t = { f, ms, hecha: false };
        tareas.push(t);
        return t;
      },
      quitar: (t) => {
        if (t) t.hecha = true;
      },
    };
    let token = "tok-ficticio";
    const cancelar = crearSuscripcionSse({
      url: () => (token ? `http://sse.invalid/stream?token=${token}` : null),
      crearFuente: (url) => new FuenteFicticia(url),
      alRecibir: () => {},
      comprobarSesion: async () => {
        comprobaciones++;
        return comprobar();
      },
      alFinDeSesion: (m) => fines.push(m),
      cierreVoluntario: () => voluntario,
      temporizador,
    });
    const ejecutarSiguiente = async () => {
      const t = tareas.find((x) => !x.hecha);
      assert.ok(t, "hay un reintento programado");
      t.hecha = true;
      await t.f();
      return t.ms;
    };
    return {
      fuentes,
      tareas,
      fines,
      cancelar,
      ejecutarSiguiente,
      get comprobaciones() {
        return comprobaciones;
      },
      sinToken: () => (token = null),
      pendientes: () => tareas.filter((x) => !x.hecha).length,
    };
  }

  test("el flujo falla ANTES de abrirse y la sesión es válida → se reintenta igualmente (observación de Codex)", async () => {
    const e = entorno();
    e.fuentes[0].onerror();
    assert.equal(e.fuentes[0].cerrada, true);
    assert.equal(e.pendientes(), 1, "reintento programado");
    assert.equal(await e.ejecutarSiguiente(), ESPERA_INICIAL_MS);
    assert.equal(e.comprobaciones, 1);
    assert.equal(e.fuentes.length, 2, "reconectado");
  });

  test("N-01: con los temporizadores del navegador (exigen this = window) el reintento se programa y reconecta", async () => {
    const original = { poner: globalThis.setTimeout, quitar: globalThis.clearTimeout };
    const estricto = (f) =>
      function (...args) {
        if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
        return f(...args);
      };
    globalThis.setTimeout = estricto(original.poner);
    globalThis.clearTimeout = estricto(original.quitar);
    try {
      const fuentes = [];
      class Fuente {
        constructor() { fuentes.push(this); }
        addEventListener() {}
        close() {}
      }
      const cancelar = crearSuscripcionSse({
        url: () => "http://sse.invalid/stream",
        crearFuente: () => new Fuente(),
        alRecibir: () => {},
        comprobarSesion: async () => {},
        alFinDeSesion: () => {},
        esperaInicial: 1,
      });
      fuentes[0].onerror();
      await new Promise((r) => original.poner(r, 30));
      assert.equal(fuentes.length, 2, "reconectado");
      cancelar();
    } finally {
      globalThis.setTimeout = original.poner;
      globalThis.clearTimeout = original.quitar;
    }
  });

  test("espera creciente hasta el máximo mientras el servicio no está disponible (red o 503); al abrir vuelve a la inicial", async () => {
    let falla = true;
    const e = entorno({
      comprobar: async () => {
        if (falla) throw Object.assign(new Error("503"), { response: { status: 503 } });
      },
    });
    e.fuentes[0].emitir("servicio-no-disponible");
    const esperas = [];
    for (let i = 0; i < 6; i++) esperas.push(await e.ejecutarSiguiente());
    assert.deepEqual(esperas, [5000, 10000, 20000, 40000, 60000, 60000]);
    assert.ok(esperas.every((ms) => ms <= ESPERA_MAXIMA_MS));
    falla = false;
    await e.ejecutarSiguiente();
    const nueva = e.fuentes.at(-1);
    nueva.onopen();
    nueva.onerror();
    assert.equal(await e.ejecutarSiguiente(), ESPERA_INICIAL_MS, "espera reiniciada al abrir");
  });

  test("la comprobación da 401 (sesión terminada) → no se reintenta (el interceptor lleva al login)", async () => {
    const e = entorno({
      comprobar: async () => {
        throw Object.assign(new Error("401"), { response: { status: 401, data: { codigo: "SESION_REVOCADA" } } });
      },
    });
    e.fuentes[0].onerror();
    await e.ejecutarSiguiente();
    assert.equal(e.pendientes(), 0);
    assert.equal(e.fuentes.length, 1);
  });

  test("sesion-revocada / sesion-expirada → fin de sesión con su motivo, sin reintentos", () => {
    for (const [evento, motivo] of [["sesion-revocada", "SESION_REVOCADA"], ["sesion-expirada", "SESION_EXPIRADA"]]) {
      const e = entorno();
      e.fuentes[0].emitir(evento);
      assert.deepEqual(e.fines, [motivo]);
      assert.equal(e.fuentes[0].cerrada, true);
      assert.equal(e.pendientes(), 0);
    }
  });

  test("durante un cierre voluntario, el aviso sesion-revocada (provocado por ese cierre) no se trata como revocación externa", () => {
    const e = entorno({ voluntario: true });
    e.fuentes[0].emitir("sesion-revocada");
    assert.deepEqual(e.fines, []);
    assert.equal(e.fuentes[0].cerrada, true);
    assert.equal(e.pendientes(), 0);
  });

  test("cancelar (desmontaje o cierre) detiene los reintentos pendientes", async () => {
    const e = entorno();
    e.fuentes[0].onerror();
    e.cancelar();
    assert.equal(e.pendientes(), 0);
  });

  test("sin sesión local no se conecta", async () => {
    const e = entorno();
    e.sinToken();
    e.fuentes[0].onerror();
    await e.ejecutarSiguiente();
    assert.equal(e.fuentes.length, 1);
  });
});
