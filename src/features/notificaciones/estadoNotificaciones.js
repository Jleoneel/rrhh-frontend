// 01B.4B (B-01) — Estado de la campana de notificaciones, sin React, para
// poder probarlo con `node --test`. useNotificaciones.js lo usa tal cual.

// Clave que identifica cada notificación recibida por SSE dentro de su
// categoría. Las de FIRMA se identifican por su `id` persistido: una misma
// acción genera una notificación por cada paso, y todas deben mostrarse y
// marcarse por separado (antes se deduplicaban por `accion_id`).
export const CLAVE_SSE = {
  FIRMA: "id",
  PERMISO: "solicitud_id",
  RECEPCION: "accion_id",
};

/** Añade una notificación recibida en tiempo real, sin duplicar la misma. */
export function agregarNotificacion(prev, categoria, data) {
  const clave = CLAVE_SSE[categoria];
  const valor = data?.[clave];
  if (valor != null && prev.some((n) => n.categoria === categoria && n[clave] === valor)) {
    return prev;
  }
  return [{ ...data, categoria }, ...prev];
}

/** Quita de la lista local la notificación indicada (misma categoría e id). */
export function quitarNotificacion(prev, notif) {
  if (notif.id == null) return prev.filter((n) => n !== notif);
  return prev.filter((n) => !(n.id === notif.id && n.categoria === notif.categoria));
}

/** Ruta del backend que registra la lectura (propia) de la notificación. */
export function rutaMarcarLeida(notif) {
  if (notif.categoria === "FIRMA") return `/firma-notificaciones/${notif.id}/leer`;
  if (notif.categoria === "RECEPCION") return `/recepcion-notificaciones/${notif.id}/leer`;
  return `/permisos/notificaciones/${notif.id}/leer`;
}

/**
 * Marca una notificación como leída en el backend.
 * Resultado:
 *  - "marcada":  el backend registró la lectura → quitar de la lista.
 *  - "retirada": 404 (ajena o ya inexistente, P4-05) → quitar de la lista.
 *  - "local":    sin id persistido (aviso informativo) → solo quitarla.
 *  - "error":    otro error → se conserva para reintentar.
 */
export async function marcarLeidaEnServidor(api, notif) {
  if (notif.id == null) return "local";
  try {
    await api.patch(rutaMarcarLeida(notif));
    return "marcada";
  } catch (err) {
    if (err?.response?.status === 404) return "retirada";
    return "error";
  }
}

// ── 01B.4B · B-01.1 — Campana: carga inicial y eventos concurrentes ──────
//
// Única fuente de verdad del estado de la campana (useNotificaciones.js solo
// la refleja en React). Reconcilia la carga inicial con lo que ocurre mientras
// está en curso:
//   - un aviso SSE recibido durante la carga se conserva aunque la respuesta
//     de la carga sea anterior a él (antes, `setNotificaciones(todas)` lo
//     sustituía);
//   - una lectura CONFIRMADA por el backend (marcada o 404) no vuelve a
//     mostrarse aunque llegue en una respuesta obsoleta (las lecturas son
//     definitivas: individuales en FIRMA, P4-06; `leida = true` en el resto);
//   - una carga sustituida por otra posterior (o tras cerrar) se descarta;
//   - «leer todas» durante una carga invalida esa carga y vuelve a cargar
//     (el backend marcó también lo que la respuesta pendiente traería), y
//     solo retira lo que se mostraba al pulsar: lo recibido después se queda.
// Sin duplicados: misma clave que agregarNotificacion (FIRMA = id).

/** Clave de una lectura confirmada (por id persistido de la notificación). */
export function claveLectura(n) {
  return n.id != null ? `${n.categoria}#${n.id}` : null;
}

/** Identidad estable de una notificación en la lista (sobrevive a recargas). */
function identidad(n) {
  const v = n.id ?? n[CLAVE_SSE[n.categoria]];
  return v != null ? `${n.categoria}|${v}` : null;
}

const porFecha = (a, b) => new Date(b.creada_en) - new Date(a.creada_en);

/**
 * @param {{ api: { patch: Function }, alCambiar?: (lista: any[]) => void,
 *           alError?: (err: unknown) => void }} deps
 */
export function crearCampana({ api, alCambiar = () => {}, alError = () => {} }) {
  let lista = [];
  let generacion = 0;
  let cargando = false;
  let avisosDuranteCarga = [];
  let ultimaCarga = null; // peticiones de la última carga (para recargar)
  let cerrada = false;
  const leidas = new Set(); // lecturas confirmadas en esta sesión de la campana

  const confirmada = (n) => {
    const c = claveLectura(n);
    return c != null && leidas.has(c);
  };
  const publicar = (nueva) => {
    lista = nueva;
    if (!cerrada) alCambiar(lista);
  };

  async function cargar(peticiones) {
    if (cerrada) return "cerrada";
    ultimaCarga = peticiones;
    const g = ++generacion;
    cargando = true;
    avisosDuranteCarga = [];
    let resultados;
    try {
      resultados = await Promise.all(peticiones.map((p) => p()));
    } catch (err) {
      if (g === generacion) cargando = false;
      alError(err);
      return "error"; // se conserva lo mostrado (incluidos los avisos)
    }
    if (cerrada || g !== generacion) return "obsoleta";
    let nueva = resultados.flat().filter((n) => !confirmada(n)).sort(porFecha);
    for (const aviso of avisosDuranteCarga) {
      if (!confirmada(aviso)) nueva = agregarNotificacion(nueva, aviso.categoria, aviso);
    }
    cargando = false;
    avisosDuranteCarga = [];
    publicar(nueva);
    return "cargada";
  }

  function recibirAviso(categoria, data) {
    if (cerrada) return;
    const aviso = { ...data, categoria };
    if (confirmada(aviso)) return;
    if (cargando) avisosDuranteCarga.push(aviso);
    publicar(agregarNotificacion(lista, categoria, data));
  }

  async function marcarLeida(notif) {
    const resultado = await marcarLeidaEnServidor(api, notif);
    if (resultado === "error") return resultado;
    if (resultado !== "local") {
      const c = claveLectura(notif);
      if (c != null) leidas.add(c);
    }
    publicar(quitarNotificacion(lista, notif));
    return resultado;
  }

  async function marcarTodasLeidas(rutas) {
    const mostradas = lista;
    try {
      await Promise.all(rutas.map((r) => api.patch(r)));
    } catch (err) {
      alError(err);
      return "error";
    }
    for (const n of mostradas) {
      const c = claveLectura(n);
      if (c != null) leidas.add(c);
    }
    const retirar = new Set(mostradas.map(identidad).filter((x) => x != null));
    const sinIdentidad = new Set(mostradas.filter((n) => identidad(n) == null));
    publicar(lista.filter((n) => !sinIdentidad.has(n) && !retirar.has(identidad(n))));
    // La carga pendiente puede traer notificaciones que el backend acaba de
    // marcar: se descarta y se vuelve a cargar.
    if (cargando && ultimaCarga) await cargar(ultimaCarga);
    return "marcadas";
  }

  return {
    cargar,
    recibirAviso,
    marcarLeida,
    marcarTodasLeidas,
    lista: () => lista,
    /** Descarta la carga en curso (desmontaje o cambio de usuario) sin cerrar la campana. */
    cancelarCarga() {
      generacion++;
      cargando = false;
      avisosDuranteCarga = [];
    },
    cerrar() {
      cerrada = true;
      generacion++;
    },
  };
}

/** Rutas de «leer todas» según lo mostrado y el tipo de usuario (sin cambios de criterio). */
export function rutasMarcarTodas(lista, { esFirmante, esServidor }) {
  const hay = (pred) => lista.some(pred);
  const rutas = [];
  if (hay((n) => n.categoria === "FIRMA")) rutas.push("/firma-notificaciones/leer-todas");
  if (hay((n) => n.categoria === "RECEPCION")) rutas.push("/recepcion-notificaciones/leer-todas");
  if (esFirmante && hay((n) => n.categoria === "PERMISO")) rutas.push("/permisos/notificaciones/leer-todas-firmante");
  if (esFirmante && hay((n) => n.categoria === "VACACION")) rutas.push("/permisos/notificaciones/leer-todas-firmante");
  // leer-todas-servidor marca TODO lo pendiente de ese servidor: una vez basta.
  if (esServidor && hay((n) => ["PERMISO", "VACACION", "CRONOGRAMA"].includes(n.categoria)))
    rutas.push("/permisos/notificaciones/leer-todas-servidor");
  return rutas;
}
