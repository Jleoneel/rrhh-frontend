import { useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";
import api from "../../shared/api/axios";
import { terminarSesionLocal, marcarCierreVoluntario, EVENTO_CAMBIO_REQUERIDO } from "../../shared/api/sesion";
import { CIERRE, borrarDatosLocales, cerrarSesion } from "./cierreSesion";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("user")) || null
  );
  const [token, setToken] = useState(localStorage.getItem("token"));

  const login = (token, firmante) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(firmante));
    setToken(token);
    setUser(firmante);
  };

  const updateUser = (patch) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem("user", JSON.stringify(next));
      return next;
    });
  };

  // 01B.4C (D-08): el backend rechazó una petición porque la cuenta debe
  // cambiar su contraseña (axios.js lo marca en localStorage y avisa).
  useEffect(() => {
    const alRequerirCambio = () => setUser((prev) => (prev ? { ...prev, debe_cambiar_password: true } : prev));
    window.addEventListener(EVENTO_CAMBIO_REQUERIDO, alRequerirCambio);
    return () => window.removeEventListener(EVENTO_CAMBIO_REQUERIDO, alRequerirCambio);
  }, []);

  // 01B.3 (T3): cierra en el servidor SOLO la sesión actual. Primero el
  // servidor; los datos locales se borran únicamente si el cierre se confirmó
  // (204) o la sesión ya no era válida (401). Sin confirmación (red, 503) NO
  // se borra nada: el usuario decide si reintentar o cerrar solo en este
  // equipo (cerrarSoloEnEsteEquipo), sabiendo que la sesión sigue activa en
  // el servidor. Devuelve { resultado: CIERRE.*, vence }.
  const logout = async () => {
    marcarCierreVoluntario(true);
    try {
      const salida = await cerrarSesion({
        almacen: localStorage,
        almacenSesion: sessionStorage,
        enviar: (token) =>
          api.post("/auth/logout", null, { headers: { Authorization: `Bearer ${token}` } }),
      });
      if (salida.resultado !== CIERRE.NO_CONFIRMADO) {
        setToken(null);
        setUser(null);
      }
      return salida;
    } finally {
      marcarCierreVoluntario(false);
    }
  };

  // Borra solo los datos de ESTE equipo, por decisión explícita del usuario
  // tras un cierre no confirmado. No revoca la sesión en el servidor.
  const cerrarSoloEnEsteEquipo = () => {
    borrarDatosLocales(localStorage, sessionStorage);
    setToken(null);
    setUser(null);
  };

  // 01B.3 (T8): la sesión ya fue revocada por el servidor (p. ej. tras cambiar
  // la contraseña); solo se borra la local y se recuerda el motivo.
  const cerrarSesionLocal = (motivo) => {
    terminarSesionLocal(motivo);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        cerrarSoloEnEsteEquipo,
        cerrarSesionLocal,
        updateUser,
        isAuthenticated: !!token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};