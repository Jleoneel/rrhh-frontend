import { useEffect, useState } from "react";
import api from "../../../shared/api/axios";
import { useAuth } from "../../auth/AuthContext";
import { irAlLogin, cierreVoluntarioEnCurso } from "../../../shared/api/sesion";
import { crearSuscripcionSse } from "../suscripcionSse";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:3001`
    : "http://localhost:3001");

/**
 * Abre un EventSource ligado a la sesión actual y gestiona su ciclo de vida
 * (lógica en suscripcionSse.js). Devuelve la función de limpieza (useEffect).
 */
function suscribirSse(ruta, alRecibir) {
  return crearSuscripcionSse({
    url: () => {
      const token = localStorage.getItem("token");
      return token ? `${API_BASE}/api${ruta}?token=${encodeURIComponent(token)}` : null;
    },
    EventSourceImpl: window.EventSource,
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

  const tipoUsuario = user?.tipo_usuario;
  const esFirmante = tipoUsuario === "FIRMANTE";
  const esServidor = tipoUsuario === "SERVIDOR";
  const esJefeArea = user?.cargo_nombre === "JEFE DE AREA";

  // Cargar al montar
  useEffect(() => {
    if (!user) return;

    const cargar = async () => {
      try {
        const promesas = [];

        // Recepción de Acciones de Personal → para cualquier usuario
        // autenticado (servidor, o firmante que también existe como
        // servidor con la misma cédula, ej. un Jefe de Área)
        promesas.push(
          api
            .get("/recepcion-notificaciones")
            .then((r) => r.data.map((n) => ({ ...n, categoria: "RECEPCION" })))
            .catch(() => []),
        );

        // Firmantes UATH/Gerente/Responsable (no Jefe de Área) → firmas + permisos + vacaciones
        if (esFirmante && !esJefeArea) {
          promesas.push(
            api
              .get("/firma-notificaciones")
              .then((r) => r.data.map((n) => ({ ...n, categoria: "FIRMA" }))),
          );
          promesas.push(
            api
              .get("/permisos/notificaciones/firmante")
              .then((r) => r.data.map((n) => ({ ...n, categoria: "PERMISO" }))),
          );
          promesas.push(
            api.get("/permisos/notificaciones/vacaciones-firmante").then(
              (r) => r.data.map((n) => ({ ...n, categoria: "VACACION" })),
            ),
          );
        }
        // Jefe de área → permisos + vacaciones
        else if (esFirmante && esJefeArea) {
          promesas.push(
            api
              .get("/permisos/notificaciones/firmante")
              .then((r) => r.data.map((n) => ({ ...n, categoria: "PERMISO" }))),
          );
          promesas.push(
            api.get("/permisos/notificaciones/vacaciones-firmante").then(
              (r) => r.data.map((n) => ({ ...n, categoria: "VACACION" })),
            ),
          );
        }
        // Servidor → permisos + vacaciones
        else if (esServidor) {
          promesas.push(
            api
              .get("/permisos/notificaciones/servidor")
              .then((r) => r.data.map((n) => ({ ...n, categoria: "PERMISO" }))),
          );
          promesas.push(
            api.get("/permisos/notificaciones/vacaciones-servidor").then(
              (r) => r.data.map((n) => ({ ...n, categoria: "VACACION" })),
            ),
          );
          promesas.push(
            api.get("/permisos/notificaciones/cronograma-servidor").then(
              (r) => r.data.map((n) => ({ ...n, categoria: "CRONOGRAMA" })),
            ),
          );
        }

        const resultados = await Promise.all(promesas);
        const todas = resultados
          .flat()
          .sort((a, b) => new Date(b.creada_en) - new Date(a.creada_en));
        setNotificaciones(todas);
      } catch (err) {
        console.error("[Notificaciones] Error cargando:", err);
      }
    };

    cargar();
  }, [user, esFirmante, esJefeArea, esServidor]);

  // SSE (01B.3): cada conexión queda ligada a la sesión. El servidor la cierra
  // con un evento: sesión revocada/expirada → fin de sesión; servicio no
  // disponible → reconexión con espera creciente.
  const agregar = (categoria, clave) => (data) =>
    setNotificaciones((prev) => {
      const existe = prev.some((n) => n[clave] === data[clave] && n.categoria === categoria);
      return existe ? prev : [{ ...data, categoria }, ...prev];
    });

  // SSE firmas (solo UATH/Gerente/Responsable)
  useEffect(() => {
    if (!esFirmante || esJefeArea) return;
    return suscribirSse("/firma-notificaciones/stream", agregar("FIRMA", "accion_id"));
  }, [esFirmante, esJefeArea]);

  // SSE permisos firmante (jefes y UATH)
  useEffect(() => {
    if (!esFirmante) return;
    return suscribirSse("/permisos/notificaciones/stream-firmante", agregar("PERMISO", "solicitud_id"));
  }, [esFirmante]);

  // SSE permisos servidor
  useEffect(() => {
    if (!esServidor) return;
    return suscribirSse("/permisos/notificaciones/stream-servidor", agregar("PERMISO", "solicitud_id"));
  }, [esServidor]);

  // SSE recepción de Acciones de Personal (cualquier usuario autenticado)
  useEffect(() => {
    if (!user) return;
    return suscribirSse("/recepcion-notificaciones/stream", agregar("RECEPCION", "accion_id"));
  }, [user]);

  const marcarLeida = async (notif) => {
    if (!notif.id) {
      // Si no tiene id, solo removerla del estado local
      setNotificaciones((prev) => prev.filter((n) => n !== notif));
      return;
    }
    try {
      if (notif.categoria === "FIRMA") {
        await api.patch(`/firma-notificaciones/${notif.id}/leer`);
      } else if (notif.categoria === "RECEPCION") {
        await api.patch(`/recepcion-notificaciones/${notif.id}/leer`);
      } else {
        await api.patch(`/permisos/notificaciones/${notif.id}/leer`);
      }
      setNotificaciones((prev) =>
        prev.filter(
          (n) => !(n.id === notif.id && n.categoria === notif.categoria),
        ),
      );
    } catch (err) {
      console.error("[Notificaciones] Error marcando leída:", err);
    }
  };

  const marcarTodasLeidas = async () => {
    try {
      const promesas = [];
      const tieneFirmas = notificaciones.some((n) => n.categoria === "FIRMA");
      const tienePermisosFirmante = notificaciones.some(
        (n) => n.categoria === "PERMISO" && esFirmante,
      );
      const tieneVacacionesFirmante = notificaciones.some(
        (n) => n.categoria === "VACACION" && esFirmante,
      );
      const tieneVacacionesServidor = notificaciones.some(
        (n) => n.categoria === "VACACION" && esServidor,
      );
      const tienePermisosServidor = notificaciones.some(
        (n) => n.categoria === "PERMISO" && esServidor,
      );
      const tieneCronogramaServidor = notificaciones.some(
        (n) => n.categoria === "CRONOGRAMA" && esServidor,
      );
      const tieneRecepcion = notificaciones.some(
        (n) => n.categoria === "RECEPCION",
      );

      if (tieneFirmas)
        promesas.push(api.patch("/firma-notificaciones/leer-todas"));
      if (tieneRecepcion)
        promesas.push(api.patch("/recepcion-notificaciones/leer-todas"));
      if (tienePermisosFirmante)
        promesas.push(
          api.patch("/permisos/notificaciones/leer-todas-firmante"),
        );
      if (tieneVacacionesFirmante)
        promesas.push(
          api.patch("/permisos/notificaciones/leer-todas-firmante"),
        );
      // leer-todas-servidor marca TODO lo pendiente de ese servidor (sin
      // filtrar por tipo), así que basta con dispararla una sola vez si
      // hay cualquiera de estas tres categorías.
      if (tienePermisosServidor || tieneVacacionesServidor || tieneCronogramaServidor)
        promesas.push(
          api.patch("/permisos/notificaciones/leer-todas-servidor"),
        );

      await Promise.all(promesas);
      setNotificaciones([]);
    } catch (err) {
      console.error("[Notificaciones] Error marcando todas leídas:", err);
    }
  };

  return { notificaciones, marcarLeida, marcarTodasLeidas };
}
