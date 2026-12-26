// N-07 — Flujo de avisos (SSE) con el token en la cabecera Authorization.
// EventSource no admite cabeceras y obligaba a poner el token en la URL. Esta
// clase ofrece la parte de su interfaz que usa suscripcionSse.js (onopen,
// onmessage, onerror, addEventListener, close) sobre fetch. No reconecta por su
// cuenta: ante cualquier corte llama a onerror y decide suscripcionSse.js.

/** Separa el texto recibido en eventos; `alEvento(nombre, datos)`. */
export function crearLectorSse(alEvento) {
  let resto = "";
  return (texto) => {
    resto += texto;
    // Un "\r" final puede ser la mitad de un "\r\n": espera al siguiente trozo.
    const retenido = resto.endsWith("\r") ? "\r" : "";
    const bloques = resto
      .slice(0, resto.length - retenido.length)
      .replace(/\r\n?/g, "\n")
      .split("\n\n");
    resto = bloques.pop() + retenido;
    for (const bloque of bloques) {
      let nombre = "message";
      const datos = [];
      for (const linea of bloque.split("\n")) {
        const i = linea.indexOf(":");
        if (i === 0) continue; // comentario (": ping")
        const campo = i < 0 ? linea : linea.slice(0, i);
        const valor = i < 0 ? "" : linea.slice(i + 1).replace(/^ /, "");
        if (campo === "event") nombre = valor || "message";
        if (campo === "data") datos.push(valor);
      }
      if (datos.length) alEvento(nombre, datos.join("\n"));
    }
  };
}

export class FlujoEventos {
  constructor(url, { token, fetchImpl = (...a) => fetch(...a) } = {}) {
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.oyentes = new Map();
    this.cerrado = false;
    this.control = new AbortController();
    this.#leer(url, token, fetchImpl);
  }

  addEventListener(nombre, f) {
    this.oyentes.set(nombre, [...(this.oyentes.get(nombre) ?? []), f]);
  }

  close() {
    this.cerrado = true;
    this.control.abort();
  }

  #emitir(nombre, data) {
    if (this.cerrado) return;
    const evento = { type: nombre, data };
    if (nombre === "message") this.onmessage?.(evento);
    for (const f of this.oyentes.get(nombre) ?? []) f(evento);
  }

  async #leer(url, token, fetchImpl) {
    try {
      const r = await fetchImpl(url, {
        headers: { Accept: "text/event-stream", Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: this.control.signal,
      });
      if (!r.ok || !r.headers.get("content-type")?.startsWith("text/event-stream")) {
        throw new Error(`Flujo de avisos rechazado (${r.status})`);
      }
      if (!this.cerrado) this.onopen?.();
      const leer = crearLectorSse((nombre, datos) => this.#emitir(nombre, datos));
      const decodificador = new TextDecoder();
      const lector = r.body.getReader();
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        leer(decodificador.decode(value, { stream: true }));
      }
      throw new Error("Flujo de avisos terminado");
    } catch (error) {
      if (this.cerrado) return;
      this.control.abort();
      this.onerror?.(error);
    }
  }
}
