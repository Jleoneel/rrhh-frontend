import axios from "axios";
import { esFinDeSesion, irAlLogin } from "./sesion";

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api`,
});

//ADJUNTA TOKEN
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  config.headers = config.headers || {};    
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

//MANEJO DE SESIONES TERMINADAS (01B.3)
// - 401 con código de sesión (revocada, expirada, inválida): se termina la
//   sesión local y se vuelve al login con el motivo, también desde
//   cambiar-password (allí un 401 sin código es "contraseña actual incorrecta").
// - 401 sin código en otras rutas: comportamiento anterior.
// - 503 SESION_NO_VERIFICABLE: el servidor no pudo verificar la sesión; NO se
//   cierra la sesión: el error llega al componente con su mensaje.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const codigo = error.response?.data?.codigo;
    const url = error.config?.url || "";

    const rutasExcluidas = [
      "auth/login",
      "auth/cambiar-password",
      "auth/logout",
    ];

    const esRutaExcluida = rutasExcluidas.some((ruta) => url.includes(ruta));

    if (status === 401 && !url.includes("auth/login") && !url.includes("auth/logout")) {
      if (esFinDeSesion(codigo)) {
        irAlLogin(codigo);
      } else if (!esRutaExcluida) {
        irAlLogin(null);
      }
    }

    return Promise.reject(error);
  },
);

export default api;
