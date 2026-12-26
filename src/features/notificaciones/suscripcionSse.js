// 01B.3 — Ciclo de vida de una suscripción SSE ligada a la sesión (T6).
// Lógica pura con dependencias inyectadas (fuente de eventos, temporizadores,
// comprobación REST) para probarla de forma aislada.
//
// - sesion-revocada / sesion-expirada → fin de sesión con su motivo (salvo
//   durante un cierre voluntario en curso: ese evento es el propio logout).
// - servicio-no-disponible o error del flujo (haya llegado a abrirse o no) →
//   reconexión con espera creciente (inicial → máxima). Antes de reconectar se
//   comprueba la sesión con una petición REST: si responde, se reconecta; si
//   da 401 la sesión terminó (el interceptor la gestiona) y no se reintenta;
//   cualquier otro fallo (red, 503) vuelve a esperar.
// - Al abrir, la espera vuelve a su valor inicial.

export const ESPERA_INICIAL_MS = 5000;
export const ESPERA_MAXIMA_MS = 60000;

export function crearSuscripcionSse({
  url, // () => string | null (null: sin sesión local → no conectar)
  crearFuente, // (url) => fuente con la interfaz de EventSource
  alRecibir,
  comprobarSesion, // () => Promise (rechaza con error.response.status si falla)
  alFinDeSesion, // (motivo) => void
  cierreVoluntario = () => false,
  // Envueltos: el navegador exige que setTimeout se invoque sobre window;
  // llamarlo como método de este objeto lanza «Illegal invocation» (N-01).
  temporizador = { poner: (f, ms) => setTimeout(f, ms), quitar: (t) => clearTimeout(t) },
  esperaInicial = ESPERA_INICIAL_MS,
  esperaMaxima = ESPERA_MAXIMA_MS,
  alError = () => {},
}) {
  let es = null;
  let pendiente = null;
  let activo = true;
  let espera = esperaInicial;

  const cerrar = () => {
    if (es) {
      es.close();
      es = null;
    }
  };

  const reintentar = () => {
    cerrar();
    if (!activo) return;
    const ms = espera;
    espera = Math.min(espera * 2, esperaMaxima);
    temporizador.quitar(pendiente);
    pendiente = temporizador.poner(async () => {
      pendiente = null;
      if (!activo) return;
      try {
        await comprobarSesion();
      } catch (error) {
        if (error?.response?.status === 401) {
          activo = false; // la sesión terminó: el interceptor lleva al login
          return;
        }
        reintentar();
        return;
      }
      conectar();
    }, ms);
  };

  const finDeSesion = (motivo) => () => {
    activo = false;
    cerrar();
    temporizador.quitar(pendiente);
    if (!cierreVoluntario()) alFinDeSesion(motivo);
  };

  function conectar() {
    if (!activo) return;
    const destino = url();
    if (!destino) return;
    es = crearFuente(destino);
    es.onopen = () => {
      espera = esperaInicial;
    };
    es.onmessage = (e) => {
      try {
        alRecibir(JSON.parse(e.data));
      } catch (err) {
        alError(err);
      }
    };
    es.addEventListener("sesion-revocada", finDeSesion("SESION_REVOCADA"));
    es.addEventListener("sesion-expirada", finDeSesion("SESION_EXPIRADA"));
    es.addEventListener("servicio-no-disponible", reintentar);
    es.onerror = reintentar;
  }

  conectar();
  return () => {
    activo = false;
    temporizador.quitar(pendiente);
    cerrar();
  };
}
