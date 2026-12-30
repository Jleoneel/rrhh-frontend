import api from "../../../shared/api/axios";

const dashboardAPI = {
  getAccionesResumen: async () => {
    try {
      const response = await api.get("/dashboard/acciones-resumen");
      return response.data;
    } catch (error) {
      console.error("Error al obtener resumen de acciones:", error);
      throw error;
    }
  },

  // Mismo endpoint que usa la pantalla de Reporte Permisos: "todos" trae el
  // conteo por estado de todo lo que el usuario puede ver (no solo hoy).
  getPermisosResumen: async () => {
    const response = await api.get("/permisos/reporte?todos=true&limit=1");
    return response.data;
  },

  // El reporte de vacaciones ya trae "todos" por defecto.
  getVacacionesResumen: async () => {
    const response = await api.get("/permisos/reporte-vacaciones?limit=1");
    return response.data;
  },
};

export default dashboardAPI;