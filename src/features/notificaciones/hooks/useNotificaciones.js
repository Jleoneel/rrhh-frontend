import { useEffect, useState } from "react";
import api from "../../../shared/api/axios";
import { useAuth } from "../../auth/AuthContext";
import { FlujoEventos } from "../../../shared/api/flujoEventos";
import { irAlLogin, cierreVoluntarioEnCurso } from "../../../shared/api/sesion";
import { crearSuscripcionSse } from "../suscripcionSse";
import { crearCampana, rutasMarcarTodas } from "../estadoNotificaciones";
import { esJefeArea as tieneCargoJefeArea } from "../../../shared/auth/roles";

// Vacía en producción: mismo origen, a través del proxy, como el resto de las
// llamadas (N-02).
const API_BASE = import.meta.env.VITE_API_URL || "";

/**
 * Abre un flujo de avisos ligado a la sesión actual y gestiona su ciclo de vida
 * (lógica en suscripcionSse.js). Devuelve la función de limpieza (useEffect).
 */
function suscribirSse(ruta, alRecibir) {
  return crearSuscripcionSse({
    url: () => {
      return localStorage.getItem("token") ? `${API_BASE}/api${ruta}` : null;
    },
    crearFuente: (url) => new FlujoEventos(url, { token: localStorage.getItem("token") }),
    alRecibir,
    comprobarSesion: () => api.get("/recepcion-notificaciones"),
    alFinDeSesion: irAlLogin,
    cierreVoluntario: cierreVoluntarioEnCurso,
    alError: (err) => console.error(`[SSE ${ruta}]`, err),
  });
}

export function useNotificaciones() {
  const { user } = useAuth();
  const [notificaciones, setNotificaciones] = useState([]);
  // 01B.4B · B-01.1: el estado lo gobierna la campana (estadoNotificaciones.js),
  // que reconcilia la carga inicial con los avisos y lecturas concurrentes;
  // este hook solo lo refleja en React.
  const [campana] = useState(() =>
    crearCampana({
      api,
      alCambiar: setNotificaciones,
      alError: (err) => console.error("[Notificaciones]", err),
    }),
  );

  const tipoUsuario = user?.tipo_usuario;
  const esFirmante = tipoUsuario === "FIRMANTE";
  const esServidor = tipoUsuario === "SERVIDOR";
  const esJefeArea = tieneCargoJefeArea(user);
  // 01B.4C (D-08): sin cargas ni SSE mientras la cuenta deba cambiar la
  // contraseña (el backend los rechaza con 403).
  const activo = !!user && user.debe_cambiar_password !== true;

  // Cargar al montar
  useEffect(() => {
    if (!activo) return;

    // Peticiones de la carga (funciones: la campana puede repetirlas).
    const promesas = [];

    // Recepción de Acciones de Personal → para cualquier usuario
    // autenticado (servidor, o firmante que también existe como
    // servidor con la misma cédula, ej. un Jefe de Área)
    promesas.push(() =>
      api
        .get("/recepcion-notificaciones")
        .then((r) => r.data.map((n) => ({ ...n, categoria: "RECEPCION" })))
        .catch(() => []),
    );

    // Firmantes UATH/Gerente/Responsable (no Jefe de Área) → firmas + permisos + vacaciones
    if (esFirmante && !esJefeArea) {
      promesas.push(() =>
        api
          .get("/firma-notificaciones")
          .then((r) => r.data.map((n) => ({ ...n, categoria: "FIRMA" }))),
      );
      promesas.push(() =>
        api
          .get("/permisos/notificaciones/firmante")
          .then((r) => r.data.map((n) => ({ ...n, categoria: "PERMISO" }))),
      );
      promesas.push(() =>
        api.get("/permisos/notificaciones/vacaciones-firmante").then(
          (r) => r.data.map((n) => ({ ...n, categoria: "VACACION" })),
        ),
      );
    }
    // Jefe de área → permisos + vacaciones
    else if (esFirmante && esJefeArea) {
      promesas.push(() =>
        api
          .get("/permisos/notificaciones/firmante")
          .then((r) => r.data.map((n) => ({ ...n, categoria: "PERMISO" }))),
      );
      promesas.push(() =>
        api.get("/permisos/notificaciones/vacaciones-firmante").then(
          (r) => r.data.map((n) => ({ ...n, categoria: "VACACION" })),
        ),
      );
    }
    // Servidor → permisos + vacaciones
    else if (esServidor) {
      promesas.push(() =>
        api
          .get("/permisos/notificaciones/servidor")
          .then((r) => r.data.map((n) => ({ ...n, categoria: "PERMISO" }))),
      );
      promesas.push(() =>
        api.get("/permisos/notificaciones/vacaciones-servidor").then(
          (r) => r.data.map((n) => ({ ...n, categoria: "VACACION" })),
        ),
      );
      promesas.push(() =>
        api.get("/permisos/notificaciones/cronograma-servidor").then(
          (r) => r.data.map((n) => ({ ...n, categoria: "CRONOGRAMA" })),
        ),
      );
    }

    // Una carga sustituida (cambio de usuario o desmontaje) se descarta.
    campana.cargar(promesas);
    return () => campana.cancelarCarga();
  }, [user, activo, esFirmante, esJefeArea, esServidor, campana]);

  // SSE (01B.3): cada conexión queda ligada a la sesión. El servidor la cierra
  // con un evento: sesión revocada/expirada → fin de sesión; servicio no
  // disponible → reconexión con espera creciente.
  // 01B.4B (B-01): la clave de cada categoría está en estadoNotificaciones.js
  // (FIRMA: el id persistido de la notificación). B-01.1: los avisos entran
  // en la campana, que los conserva aunque haya una carga en curso. `campana`
  // es estable (useState), así que no provoca resuscripciones.

  // SSE firmas (solo UATH/Gerente/Responsable)
  useEffect(() => {
    if (!activo || !esFirmante || esJefeArea) return;
    return suscribirSse("/firma-notificaciones/stream", (d) => campana.recibirAviso("FIRMA", d));
  }, [activo, esFirmante, esJefeArea, campana]);

  // SSE permisos firmante (jefes y UATH)
  useEffect(() => {
    if (!activo || !esFirmante) return;
    return suscribirSse("/permisos/notificaciones/stream-firmante", (d) => campana.recibirAviso("PERMISO", d));
  }, [activo, esFirmante, campana]);

  // SSE permisos servidor
  useEffect(() => {
    if (!activo || !esServidor) return;
    return suscribirSse("/permisos/notificaciones/stream-servidor", (d) => campana.recibirAviso("PERMISO", d));
  }, [activo, esServidor, campana]);

  // SSE recepción de Acciones de Personal (cualquier usuario autenticado)
  useEffect(() => {
    if (!activo) return;
    return suscribirSse("/recepcion-notificaciones/stream", (d) => campana.recibirAviso("RECEPCION", d));
  }, [activo, campana]);

  const marcarLeida = async (notif) => {
    // Lectura registrada en el backend (individual en FIRMA, P4-06); 404 →
    // se retira; red o 500 → se conserva para reintentar.
    const resultado = await campana.marcarLeida(notif);
    if (resultado === "error") {
      console.error("[Notificaciones] Error marcando leída:", notif.categoria, notif.id);
    }
  };

  const marcarTodasLeidas = () =>
    campana.marcarTodasLeidas(
      rutasMarcarTodas(campana.lista(), { esFirmante, esServidor }),
    );

  return { notificaciones, marcarLeida, marcarTodasLeidas };
}
