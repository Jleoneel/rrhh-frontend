// N-07 — Flujo de avisos sobre fetch: el token va en la cabecera, nunca en la
// URL, y se leen bien los eventos que envía sseManager.js del backend.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { crearLectorSse, FlujoEventos } from "../src/shared/api/flujoEventos.js";
import { esVisible, mensajeDeError } from "../src/shared/api/archivoSeguro.js";

test("lector: eventos partidos en cualquier punto, comentarios, nombres, \\r\\n y varias líneas de datos", () => {
  const flujo = ': ping\n\ndata: {"a":"ñ"}\n\nevent: sesion-revocada\r\ndata: {}\r\n\r\ndata: uno\ndata: dos\n\nevent: sin-datos\n\n';
  const esperado = [["message", '{"a":"ñ"}'], ["sesion-revocada", "{}"], ["message", "uno\ndos"]];
  for (let paso = 1; paso <= flujo.length; paso++) {
    const vistos = [];
    const leer = crearLectorSse((n, d) => vistos.push([n, d]));
    for (let i = 0; i < flujo.length; i += paso) leer(flujo.slice(i, i + paso));
    assert.deepEqual(vistos, esperado, `trozos de ${paso}`);
  }
});

async function conServidor(manejador, f) {
  const srv = http.createServer(manejador);
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try {
    await f(`http://127.0.0.1:${srv.address().port}`);
  } finally {
    srv.closeAllConnections();
    await new Promise((r) => srv.close(r));
  }
}

test("flujo real: token en Authorization, sin token en la URL; recibe, y avisa del corte una vez", async () => {
  let peticion;
  await conServidor((req, res) => {
    peticion = { url: req.url, auth: req.headers.authorization };
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.write('data: {"tipo":"X"}\n\n');
    setTimeout(() => res.end("event: servicio-no-disponible\ndata: {}\n\n"), 20);
  }, async (base) => {
    const vistos = [];
    await new Promise((fin) => {
      const f = new FlujoEventos(`${base}/api/x/stream`, { token: "tok-ficticio" });
      f.onopen = () => vistos.push("abierto");
      f.onmessage = (e) => vistos.push(JSON.parse(e.data).tipo);
      f.addEventListener("servicio-no-disponible", () => vistos.push("no-disponible"));
      f.onerror = () => { vistos.push("error"); fin(); };
    });
    assert.deepEqual(vistos, ["abierto", "X", "no-disponible", "error"]);
    assert.deepEqual(peticion, { url: "/api/x/stream", auth: "Bearer tok-ficticio" });
  });
});

test("flujo real: 401 → error sin abrir; close() corta la conexión sin avisar de error", async () => {
  let cortada;
  const corte = new Promise((r) => (cortada = r));
  await conServidor((req, res) => {
    if (req.url === "/no") return res.writeHead(401).end("{}");
    req.on("close", cortada);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    return res.write(": ping\n\n");
  }, async (base) => {
    await new Promise((fin) => {
      const f = new FlujoEventos(`${base}/no`, { token: "t" });
      f.onopen = () => assert.fail("no debe abrirse");
      f.onerror = fin;
    });
    const f = new FlujoEventos(`${base}/si`, { token: "t" });
    f.onerror = () => assert.fail("cerrar no es un error");
    await new Promise((r) => (f.onopen = r));
    f.close();
    await corte;
    await new Promise((r) => setTimeout(r, 20));
  });
});

test("archivos: solo PDF e imágenes se muestran; el mensaje del servidor se lee del Blob", async () => {
  assert.equal(esVisible("application/pdf"), true);
  assert.equal(esVisible("image/png; charset=x"), true);
  for (const t of ["text/html", "image/svg+xml", "", undefined]) assert.equal(esVisible(t), false, t);
  const error = { response: { data: new Blob([JSON.stringify({ message: "No encontrado" })]) } };
  assert.equal(await mensajeDeError(error), "No encontrado");
  assert.match(await mensajeDeError({}), /Intente nuevamente/);
});

test("ninguna pantalla pone el token en una URL", () => {
  const src = new URL("../src", import.meta.url).pathname;
  const culpables = readdirSync(src, { recursive: true })
    .filter((f) => /\.jsx?$/.test(f))
    .filter((f) => /[?&]token=|new EventSource|window\.EventSource/.test(readFileSync(join(src, f), "utf8")));
  assert.deepEqual(culpables, []);
});
