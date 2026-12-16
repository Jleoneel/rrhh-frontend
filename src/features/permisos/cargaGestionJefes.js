// 01B.4B (B-02) — Carga inicial de la pantalla Gestión de Jefes.
//
// Atribuciones vigentes (matriz de autorización; D-02, D-03, A-05 y P4-07),
// sin ampliarlas en el cliente:
//   - Todos los cargos que usan la pantalla (ADM, RESP, ASIS y equivalentes):
//     listado de unidades y jefaturas (/permisos/jefes) y posibles duplicados.
//   - Solo ADM y RESP: lista de firmantes para ASIGNAR JEFATURAS (P4-07, D-03)
//     y listado de cuentas de servidor (/permisos/usuarios-servidor, D-02).
// Para el ASIS esas dos respuestas son 403 ESPERADOS: se tratan como «función
// no disponible para su cargo» (lista vacía y capacidad en false), y la
// pantalla carga para que pueda crear unidades SIN jefatura (A-05).
// Cualquier otro error (500, red, sesión, o un 403 en una petición que su
// cargo sí debe poder hacer) se propaga: la pantalla lo informa como antes.

export const RUTAS_GESTION_JEFES = {
  jefes: (todas) => `/permisos/jefes${todas ? "?todas=true" : ""}`,
  firmantes: "/permisos/firmantes-disponibles",
  cuentasServidor: "/permisos/usuarios-servidor?limit=1000",
  duplicados: "/permisos/unidades-posibles-duplicados",
};

/** Petición reservada a ADM y RESP: un 403 significa «no disponible para el cargo». */
function reservadaAdministracion(peticion) {
  return peticion.then(
    (r) => ({ disponible: true, datos: r.data }),
    (err) => {
      if (err?.response?.status === 403) return { disponible: false, datos: null };
      throw err;
    },
  );
}

/**
 * @param {{ get: (ruta: string) => Promise<{ data: any }> }} api cliente HTTP (axios)
 * @param {{ mostrarTodas?: boolean }} opciones
 */
export async function cargarGestionJefes(api, { mostrarTodas = false } = {}) {
  const [unidades, firmantes, cuentas, duplicados] = await Promise.all([
    api.get(RUTAS_GESTION_JEFES.jefes(mostrarTodas)).then((r) => r.data),
    reservadaAdministracion(api.get(RUTAS_GESTION_JEFES.firmantes)),
    reservadaAdministracion(api.get(RUTAS_GESTION_JEFES.cuentasServidor)),
    api.get(RUTAS_GESTION_JEFES.duplicados).then((r) => r.data),
  ]);
  return {
    unidades,
    firmantes: firmantes.disponible ? firmantes.datos : [],
    servidores: cuentas.disponible ? cuentas.datos?.data || [] : [],
    duplicados,
    capacidades: {
      // Asignar o cambiar jefaturas (crear con jefe, editar jefes): ADM y RESP.
      asignarJefaturas: firmantes.disponible,
      // Buscar servidores por su cuenta para trasladarlos a una unidad.
      listarCuentasServidor: cuentas.disponible,
    },
  };
}
