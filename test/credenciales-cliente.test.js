// 01B.4C — Gestión de credenciales en el cliente (D-08; P4-08, P4-09, P4-10;
// Q-C1…Q-C5). Contraparte del backend: test/auth/regresion/credenciales.test.js.
// Lógica pura y contratos estáticos (sin navegador ni renderizado: 01B4A-CX-3).
// Datos ficticios.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  LONGITUD_MINIMA,
  MAXIMO_BYTES,
  reglasIncumplidas,
  reglasDelError,
  textoReglas,
} from "../src/shared/auth/politicaPassword.js";
import {
  avisoCuentaVinculada,
  confirmacionRestablecimiento,
  ofrecerRecuperacionVinculada,
  restablecerConConfirmacion,
  tituloCredencialServidor,
  contenidoCredencial,
  credencialDeRespuesta,
  formatearVigencia,
  mostrarCredencialTemporal,
  textoEstadoCredencial,
} from "../src/shared/auth/credencialTemporal.js";
import {
  EVENTO_CAMBIO_REQUERIDO,
  finalizarCambioObligatorio,
  MENSAJES_FIN_SESION,
  esFinDeSesion,
  restriccionDeSesion,
  senalarCambioRequerido,
} from "../src/shared/api/sesion.js";

const leer = (ruta) => readFile(new URL(`../${ruta}`, import.meta.url), "utf8");
const CEDULA = "9999999912";
const RESPUESTA = {
  credencial_temporal: { valor: "AbcdEfgh23Jkmn45PqrS", expira_en: "2026-12-19T15:00:00.000Z", vigencia_horas: 72 },
};

function almacenFicticio(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  const escrituras = [];
  return {
    escrituras,
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => {
      escrituras.push(k);
      datos.set(k, String(v));
    },
    removeItem: (k) => datos.delete(k),
  };
}

describe("01B.4C — política de contraseñas (P4-10, Q-C3)", () => {
  test("mínimo 15 caracteres (contados como caracteres, sin espacios iniciales ni finales)", () => {
    assert.equal(LONGITUD_MINIMA, 15);
    assert.deepEqual(reglasIncumplidas("a".repeat(14)), ["LONGITUD_MINIMA"]);
    assert.deepEqual(reglasIncumplidas("a".repeat(15)), []);
    assert.deepEqual(reglasIncumplidas(`   ${"b".repeat(14)}   `), ["LONGITUD_MINIMA"]);
    assert.deepEqual(reglasIncumplidas("ñ".repeat(8)), ["LONGITUD_MINIMA"], "16 bytes pero 8 caracteres");
    assert.deepEqual(reglasIncumplidas("ñ".repeat(15)), []);
    assert.deepEqual(reglasIncumplidas(undefined), ["LONGITUD_MINIMA"]);
  });

  test("máximo 72 bytes, distinta de la actual, sin la cédula", () => {
    assert.equal(MAXIMO_BYTES, 72);
    assert.deepEqual(reglasIncumplidas("ñ".repeat(37)), ["LONGITUD_MAXIMA"]);
    assert.deepEqual(reglasIncumplidas("x".repeat(72)), []);
    assert.deepEqual(reglasIncumplidas("Frase#Ficticia#2026", { actual: " Frase#Ficticia#2026 " }), ["IGUAL_A_LA_ACTUAL"]);
    assert.deepEqual(reglasIncumplidas(`Clave${CEDULA}Ficticia`, { cedula: CEDULA }), ["CONTIENE_CEDULA"]);
    assert.deepEqual(reglasIncumplidas("Frase#Ficticia#2026", { actual: "otra", cedula: CEDULA }), []);
  });

  test("mensajes y reglas del 400 PASSWORD_NO_CUMPLE del backend", () => {
    assert.match(textoReglas(["LONGITUD_MINIMA", "CONTIENE_CEDULA"]), /15 caracteres.*cédula/);
    const err = { response: { status: 400, data: { codigo: "PASSWORD_NO_CUMPLE", reglas: ["IGUAL_A_LA_ACTUAL"] } } };
    assert.deepEqual(reglasDelError(err), ["IGUAL_A_LA_ACTUAL"]);
    assert.equal(reglasDelError({ response: { status: 400, data: { message: "x" } } }), null);
    assert.equal(reglasDelError({ response: { status: 403, data: { codigo: "PASSWORD_NO_CUMPLE", reglas: [] } } }), null);
  });
});

describe("01B.4C — credencial temporal mostrada una sola vez (P4-08)", () => {
  test("solo una credencial bien formada de la respuesta del backend", () => {
    assert.deepEqual(credencialDeRespuesta(RESPUESTA), { valor: RESPUESTA.credencial_temporal.valor, expiraEn: RESPUESTA.credencial_temporal.expira_en, horas: 72 });
    for (const d of [undefined, {}, { credencial_temporal: {} }, { credencial_temporal: { valor: "" } }, { credencial_temporal: { valor: 123 } }]) {
      assert.equal(credencialDeRespuesta(d), null);
    }
  });

  test("el contenido muestra la credencial, la vigencia y el aviso de entrega; todo escapado", () => {
    const html = contenidoCredencial(credencialDeRespuesta(RESPUESTA), { titular: "<img src=x onerror=alert(1)> FICTICIO" });
    assert.ok(html.includes(RESPUESTA.credencial_temporal.valor));
    assert.ok(html.includes("72 horas"));
    assert.ok(html.includes(formatearVigencia(RESPUESTA.credencial_temporal.expira_en)));
    assert.match(html, /canal institucional confidencial/);
    assert.match(html, /única vez/);
    assert.ok(!html.includes("<img"), "el nombre no inyecta HTML");
    assert.ok(html.includes("&lt;img"));
    assert.equal(formatearVigencia("no-es-fecha"), "");
  });

  test("el modal se abre una vez, no se cierra por fuera y no guarda nada (ni almacenamiento ni consola)", async () => {
    const llamadas = [];
    const Swal = { fire: async (o) => { llamadas.push(o); return { isConfirmed: true }; }, showValidationMessage: () => {} };
    const local = almacenFicticio();
    const sesion = almacenFicticio();
    const previos = { localStorage: globalThis.localStorage, sessionStorage: globalThis.sessionStorage };
    const consola = [];
    const originales = {};
    for (const m of ["log", "info", "warn", "error", "debug"]) {
      originales[m] = console[m];
      console[m] = (...a) => consola.push(a.join(" "));
    }
    globalThis.localStorage = local;
    globalThis.sessionStorage = sesion;
    try {
      assert.equal(await mostrarCredencialTemporal(Swal, RESPUESTA, { titular: "SERVIDOR FICTICIO" }), true);
      assert.equal(await mostrarCredencialTemporal(Swal, {}), false, "sin credencial no hay modal");
    } finally {
      Object.assign(globalThis, previos);
      for (const m of Object.keys(originales)) console[m] = originales[m];
    }
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0].allowOutsideClick, false);
    assert.equal(llamadas[0].allowEscapeKey, false);
    assert.ok(llamadas[0].html.includes(RESPUESTA.credencial_temporal.valor));
    assert.deepEqual(local.escrituras, []);
    assert.deepEqual(sesion.escrituras, []);
    assert.ok(!consola.join("\n").includes(RESPUESTA.credencial_temporal.valor));
  });

  test("el módulo no persiste la credencial (sin almacenamiento, URL ni consola)", async () => {
    // Solo el código: los comentarios explican precisamente lo que no se hace.
    const fuente = (await leer("src/shared/auth/credencialTemporal.js")).replace(/^\s*\/\/.*$/gm, "");
    for (const prohibido of ["localStorage", "sessionStorage", "console.", "location", "history.", "indexedDB", "document.cookie"]) {
      assert.ok(!fuente.includes(prohibido), prohibido);
    }
  });

  test("estado de la credencial de cada cuenta (información operativa de la UATH)", () => {
    assert.equal(textoEstadoCredencial("PENDIENTE_ENTREGA"), "Pendiente de entrega de credencial");
    assert.equal(textoEstadoCredencial("TEMPORAL_CADUCADA"), "Credencial temporal caducada");
    assert.equal(textoEstadoCredencial("TEMPORAL_VIGENTE"), "Credencial temporal vigente");
    assert.equal(textoEstadoCredencial("ACTIVA"), "Activa");
    assert.equal(textoEstadoCredencial(undefined), "");
  });
});

describe("01B.4C — sesión restringida en el cliente (D-08, N-05)", () => {
  test("clasifica los 403 de la sesión restringida y la credencial caducada", () => {
    const e = (status, codigo) => ({ response: { status, data: { codigo } } });
    assert.equal(restriccionDeSesion(e(403, "CAMBIO_PASSWORD_REQUERIDO")), "CAMBIO");
    assert.equal(restriccionDeSesion(e(403, "CREDENCIAL_TEMPORAL_CADUCADA")), "CADUCADA");
    assert.equal(restriccionDeSesion(e(403, "OTRO")), null);
    assert.equal(restriccionDeSesion(e(401, "CAMBIO_PASSWORD_REQUERIDO")), null);
    assert.equal(restriccionDeSesion(undefined), null);
    assert.equal(esFinDeSesion("CREDENCIAL_TEMPORAL_CADUCADA"), true);
    assert.match(MENSAJES_FIN_SESION.CREDENCIAL_TEMPORAL_CADUCADA, /Talento Humano/);
  });

  test("CAMBIO_PASSWORD_REQUERIDO marca la sesión local y avisa una sola vez", () => {
    const almacen = almacenFicticio({ user: JSON.stringify({ nombre: "FICTICIO", debe_cambiar_password: false }) });
    const destino = new EventTarget();
    let avisos = 0;
    destino.addEventListener(EVENTO_CAMBIO_REQUERIDO, () => avisos++);
    assert.equal(senalarCambioRequerido(almacen, destino), true);
    assert.equal(JSON.parse(almacen.getItem("user")).debe_cambiar_password, true);
    assert.equal(senalarCambioRequerido(almacen, destino), false, "idempotente");
    assert.equal(avisos, 1);
    assert.equal(senalarCambioRequerido(almacenFicticio(), destino), false, "sin sesión local no hace nada");
    assert.equal(senalarCambioRequerido(almacenFicticio({ user: "{roto" }), destino), false);
  });

  test("interceptor, diseño y notificaciones: sin páginas ni SSE mientras la cuenta deba cambiar su contraseña", async () => {
    const axios = await leer("src/shared/api/axios.js");
    assert.match(axios, /restriccionDeSesion\(error\)/);
    assert.match(axios, /restriccion === "CAMBIO"\) senalarCambioRequerido\(\)/);
    assert.match(axios, /restriccion === "CADUCADA" && !url\.includes\("auth\/login"\)/);
    const layout = await leer("src/shared/components/Layout/MainLayout.jsx");
    assert.match(layout, /\{!restringida && \(\s*<Suspense[\s\S]*?<Outlet/);
    assert.match(layout, /<CambioPasswordObligatorio \/>/);
    const proveedor = await leer("src/features/auth/AuthProvider.jsx");
    assert.match(proveedor, /addEventListener\(EVENTO_CAMBIO_REQUERIDO/);
    const notif = await leer("src/features/notificaciones/hooks/useNotificaciones.js");
    assert.match(notif, /const activo = !!user && user\.debe_cambiar_password !== true;/);
    const sse = [...notif.matchAll(/useEffect\(\(\) => \{\n\s+if \(([^)]*)\) return;\n\s+return suscribirSse/g)].map((m) => m[1]);
    assert.equal(sse.length, 1, "una sola conexión SSE (antes 4: ver estadoNotificaciones.js)");
    for (const condicion of sse) assert.match(condicion, /^!activo( \|\||$)/, condicion);
    assert.match(notif, /useEffect\(\(\) => \{\n\s+if \(!activo\) return;\n\n\s+\/\/ Peticiones de la carga/);
  });

  test("cambio de contraseña (obligatorio y voluntario): política de 15 caracteres; sin la regla anterior de 6", async () => {
    for (const ruta of ["src/shared/components/Layout/CambioPasswordObligatorio.jsx", "src/shared/components/Layout/Header.jsx"]) {
      const fuente = await leer(ruta);
      assert.match(fuente, /reglasIncumplidas\(form\.passwordNueva, \{\n\s+actual: form\.passwordActual,\n\s+cedula: user\?\.cedula,/, ruta);
      assert.ok(!/length < 6|6 caracteres/.test(fuente), ruta);
    }
    const obligatorio = await leer("src/shared/components/Layout/CambioPasswordObligatorio.jsx");
    assert.ok(!/tu cédula\)/.test(obligatorio), "la credencial temporal ya no es la cédula");
  });
});

describe("01B.4C — emisión de credenciales desde la UATH (P4-08, P4-09, Q-C1)", () => {
  test("servicios: el operador no envía contraseñas", async () => {
    const s = await leer("src/features/permisos/hooks/permisos.uath.service.js");
    assert.match(s, /export const resetPasswordServidor = \(servidorId\) =>\n\s+api\.patch\(`\/servidores\/\$\{servidorId\}\/reset-password`\)\.then/);
    assert.match(s, /api\.post\("\/permisos\/usuarios-servidor", \{ servidor_id \}\)/);
    assert.match(s, /api\.post\("\/permisos\/jefes-firmante", \{ cedula, nombre, unidad_organica_id \}\)/);
    assert.ok(!/password/.test(s.replace(/reset-password/g, "")), "ningún cuerpo con password");
  });

  test("Gestión de Permisos: «Generar credencial temporal» ya no restablece a la cédula (C-H1); la credencial se muestra una vez", async () => {
    const p = await leer("src/features/permisos/pages/GestionPermisos.jsx");
    assert.match(p, /resetPasswordServidor\(servidor\.servidor_id\);/);
    assert.ok(!/resetPasswordServidor\([^)]*cedula/.test(p), "sin la cédula como clave");
    assert.ok(!/reseteada a \$\{servidor\.cedula\}|nueva contraseña será/i.test(p));
    assert.ok(!/contraseña inicial será su número de cédula/i.test(p), "creación masiva sin cédula");
    assert.match(p, /pendientes de entrega/);
    assert.ok(!/formPassword|password:/.test(p), "alta sin contraseña elegida");
    assert.equal((p.match(/mostrarCredencialTemporal\(Swal, data/g) ?? []).length, 2, "alta y restablecimiento");
    assert.match(p, /textoEstadoCredencial\(s\.estado_credencial\)/);
    assert.ok(!/localStorage|sessionStorage/.test(p));
  });

  test("Gestión de Firmantes: alta sin contraseña; credencial mostrada una vez", async () => {
    const f = await leer("src/features/firmantes/components/GestionFirmantes.jsx");
    assert.ok(!/password/.test(f));
    assert.match(f, /api\.post\("\/firmantes\/uath", \{\n\s+cedula: form\.cedula,\n\s+nombre: form\.nombre,\n\s+cargo: form\.cargo,\n\s+\}\)/);
    assert.match(f, /mostrarCredencialTemporal\(Swal, data/);
  });
});

describe("01B.4C — corrección B-01 en el cliente (I1) y transición tras el cambio obligatorio", () => {
  const e409 = (codigo, message = "procedimiento") => ({ response: { status: 409, data: { codigo, message } } });

  test("clasifica los 409 de cuenta vinculada: activa ofrece «Generar credencial temporal»; inactiva solo informa", () => {
    const activa = avisoCuentaVinculada(e409("CUENTA_FIRMANTE_VINCULADA", "Use «Generar credencial temporal»"));
    assert.equal(activa.ofrecerCredencial, true);
    assert.equal(activa.icon, "info");
    assert.equal(activa.text, "Use «Generar credencial temporal»");
    for (const codigo of ["CUENTA_FIRMANTE_INACTIVA_VINCULADA", "CUENTA_INACTIVA"]) {
      const aviso = avisoCuentaVinculada(e409(codigo));
      assert.equal(aviso.ofrecerCredencial, false, codigo);
      assert.equal(aviso.icon, "warning");
    }
    assert.equal(avisoCuentaVinculada(e409("OTRO")), null);
    assert.equal(avisoCuentaVinculada({ response: { status: 403, data: { codigo: "CUENTA_FIRMANTE_VINCULADA" } } }), null);
    assert.equal(avisoCuentaVinculada(undefined), null);
  });

  test("título del resultado: solo firmante, también firmante o solo servidor", () => {
    assert.match(tituloCredencialServidor({ solo_firmante: true, tambien_firmante: true }), /para su cuenta de firmante$/);
    assert.match(tituloCredencialServidor({ solo_firmante: false, tambien_firmante: true }), /también para su cuenta de firmante/);
    assert.equal(tituloCredencialServidor({}), "Credencial temporal generada");
  });

  test("Gestión de Permisos: el alta vinculada no muestra un error genérico; la recuperación pide confirmación expresa y reutiliza la emisión", async () => {
    const p = await leer("src/features/permisos/pages/GestionPermisos.jsx");
    assert.match(p, /const aviso = avisoCuentaVinculada\(err\);\n\s+if \(aviso\) \{\n\s+setModalUsuario\(false\);/);
    // B-01.1: la recuperación desde el alta ya no emite tras el aviso; pasa por la confirmación compartida.
    assert.match(p, /await ofrecerRecuperacionVinculada\(Swal, aviso, servidorSeleccionado, \{ emitir: emitirCredencial \}\);/);
    assert.match(p, /titulo: tituloCredencialServidor\(data\),/);
    assert.equal((p.match(/avisoCuentaVinculada\(err\)/g) ?? []).length, 2, "alta y emisión");
  });

  test("observación 1 de Codex: tras el cambio obligatorio la sesión local NO pasa a no restringida; se informa y se cierra", async () => {
    const orden = [];
    let restringida = true;
    await finalizarCambioObligatorio({
      notificarExito: async () => { orden.push(`exito:restringida=${restringida}`); },
      cerrarSesionLocal: (motivo) => { orden.push(`cerrar:${motivo}`); restringida = null; },
    });
    assert.deepEqual(orden, ["exito:restringida=true", "cerrar:PASSWORD_CAMBIADA"]);

    const orden2 = [];
    await assert.rejects(finalizarCambioObligatorio({
      notificarExito: async () => { throw new Error("aviso fallido"); },
      cerrarSesionLocal: (m) => orden2.push(m),
    }));
    assert.deepEqual(orden2, ["PASSWORD_CAMBIADA"], "se cierra aunque falle el aviso");

    const modal = await leer("src/shared/components/Layout/CambioPasswordObligatorio.jsx");
    assert.ok(!/updateUser/.test(modal), "no marca la sesión local como no restringida");
    assert.match(modal, /await finalizarCambioObligatorio\(\{/);
  });
});

// 01B.4C — B-01.1 (aceptación focalizada de Codex): ambos recorridos de
// «Generar credencial temporal» confirman ANTES de la petición, identifican la
// cuenta afectada y advierten de la invalidación y del cierre de sesiones.
// Interacción simulada con un Swal ficticio (sin navegador); datos ficticios.
describe("01B.4C — B-01.1: confirmación previa en el restablecimiento y en la recuperación desde el alta", () => {
  const servidor = { servidor_id: 901, nombres: "PERSONA FICTICIA", cedula: "9999999601" };
  const avisoActiva = { icon: "info", title: "Ya tiene cuenta de firmante", text: "procedimiento", ofrecerCredencial: true };
  const avisoInactiva = { icon: "warning", title: "Cuenta de firmante inactiva", text: "reactivar", ofrecerCredencial: false };
  // Swal ficticio: responde en orden con las decisiones dadas y registra los diálogos.
  const swalFicticio = (decisiones) => {
    const dialogos = [];
    return {
      dialogos,
      fire: async (opciones) => {
        dialogos.push(opciones);
        const d = decisiones.shift();
        return { isConfirmed: d === true, isDismissed: d !== true };
      },
    };
  };
  const espiaEmision = () => {
    const llamadas = [];
    return { llamadas, emitir: async (s) => { llamadas.push(s.servidor_id); } };
  };
  const efectos = (texto) => {
    assert.match(texto, /PERSONA FICTICIA \(9999999601\)/, "titular identificado");
    assert.match(texto, /Cuenta afectada:/);
    assert.match(texto, /la contraseña anterior y cualquier credencial generada antes dejarán de valer/);
    assert.match(texto, /se cerrarán sus sesiones abiertas/);
  };

  test("texto de la confirmación: cuenta afectada (servidor o firmante) y efectos; cancelar por defecto", () => {
    const ordinaria = confirmacionRestablecimiento(servidor);
    efectos(ordinaria.text);
    assert.match(ordinaria.text, /su cuenta de acceso de servidor y, si también tiene cuenta de firmante, esa cuenta/);
    const vinculada = confirmacionRestablecimiento(servidor, { cuentaFirmante: true });
    efectos(vinculada.text);
    assert.match(vinculada.text, /su cuenta de firmante existente, con la que inicia sesión \(no se crea una cuenta de servidor\)/);
    for (const o of [ordinaria, vinculada]) {
      assert.equal(o.showCancelButton, true);
      assert.equal(o.focusCancel, true);
      assert.equal(o.icon, "warning");
    }
  });

  test("restablecimiento ordinario: cancelar no hace ninguna petición; confirmar emite una sola vez", async () => {
    for (const decision of [false, undefined]) {
      const swal = swalFicticio([decision]);
      const espia = espiaEmision();
      assert.equal(await restablecerConConfirmacion(swal, servidor, { emitir: espia.emitir }), false);
      assert.deepEqual(espia.llamadas, [], "sin petición al cancelar o cerrar");
      assert.equal(swal.dialogos.length, 1);
    }
    const swal = swalFicticio([true]);
    const espia = espiaEmision();
    assert.equal(await restablecerConConfirmacion(swal, servidor, { emitir: espia.emitir }), true);
    assert.deepEqual(espia.llamadas, [901]);
    efectos(swal.dialogos[0].text);
  });

  test("recuperación desde el alta (409): aviso → la MISMA confirmación → emisión; cada cancelación sin efectos", async () => {
    // 1) Cerrar el aviso del 409: ni confirmación ni petición.
    let swal = swalFicticio([false]);
    let espia = espiaEmision();
    assert.equal(await ofrecerRecuperacionVinculada(swal, avisoActiva, servidor, { emitir: espia.emitir }), false);
    assert.deepEqual(espia.llamadas, []);
    assert.equal(swal.dialogos.length, 1);

    // 2) Elegir «Generar credencial temporal» y cancelar en la confirmación: sin petición.
    swal = swalFicticio([true, false]);
    espia = espiaEmision();
    assert.equal(await ofrecerRecuperacionVinculada(swal, avisoActiva, servidor, { emitir: espia.emitir }), false);
    assert.deepEqual(espia.llamadas, [], "la emisión exige la segunda confirmación");
    assert.equal(swal.dialogos.length, 2);
    assert.deepEqual(swal.dialogos[1], confirmacionRestablecimiento(servidor, { cuentaFirmante: true }), "misma confirmación compartida");
    efectos(swal.dialogos[1].text);

    // 3) Confirmar ambos: una sola emisión.
    swal = swalFicticio([true, true]);
    espia = espiaEmision();
    assert.equal(await ofrecerRecuperacionVinculada(swal, avisoActiva, servidor, { emitir: espia.emitir }), true);
    assert.deepEqual(espia.llamadas, [901]);

    // 4) Cuenta de firmante inactiva: solo se informa; ni confirmación ni petición.
    swal = swalFicticio([true]);
    espia = espiaEmision();
    assert.equal(await ofrecerRecuperacionVinculada(swal, avisoInactiva, servidor, { emitir: espia.emitir }), false);
    assert.deepEqual(espia.llamadas, []);
    assert.equal(swal.dialogos.length, 1);
    assert.equal(swal.dialogos[0].showCancelButton, false);
  });

  test("Gestión de Permisos: ambos recorridos usan la confirmación compartida; ninguno emite sin ella", async () => {
    const p = await leer("src/features/permisos/pages/GestionPermisos.jsx");
    assert.match(p, /await restablecerConConfirmacion\(Swal, servidor, \{ emitir: emitirCredencial \}\);/);
    assert.match(p, /await ofrecerRecuperacionVinculada\(Swal, aviso, servidorSeleccionado, \{ emitir: emitirCredencial \}\);/);
    // emitirCredencial solo se pasa como callback a la confirmación; nunca se invoca directamente.
    assert.equal((p.match(/emitirCredencial\(/g) ?? []).length, 0, "sin llamadas directas a emitirCredencial");
    assert.ok(!/r\.isConfirmed\) await emitirCredencial/.test(p));
    assert.ok(!/dejarán de valer/.test(p), "el texto de efectos vive solo en la confirmación compartida");
  });
});
