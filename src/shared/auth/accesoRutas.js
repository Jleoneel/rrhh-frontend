// Qué páginas puede abrir cada persona. Única regla para el menú (Sidebar) y
// para las rutas (ProtectedRoute): quien escribe la dirección a mano llega a lo
// mismo que ve en su menú. No sustituye al backend, que autoriza cada petición.
import { esAsistenteUath, esGerente, esJefeArea, esResponsableUath } from "./roles.js";
import { verCronogramaVacaciones } from "../components/Layout/menuAlcance.js";

const esAdmin = (u) => u?.es_admin === true;
const tieneUnidades = (u) => u?.es_jefe === true;
const administraUath = (u) => esAdmin(u) || esResponsableUath(u);
const gestionaPermisos = (u) => administraUath(u) || esAsistenteUath(u);
const todos = () => true;

const RUTAS_FIRMANTE = {
  "/dashboard": (u) => !esJefeArea(u),
  // Un jefe de área solo entra si su cargo firma algún tipo de acción.
  "/acciones": (u) => !esJefeArea(u) || u?.firma_acciones === true,
  "/gestionusuarios": administraUath,
  "/adjuntardistributivo": administraUath,
  "/permisos/gestion": gestionaPermisos,
  "/permisos/jefes": gestionaPermisos,
  "/permisos/reporte": gestionaPermisos,
  "/permisos/bandeja": (u) => esAdmin(u) || esJefeArea(u) || esGerente(u) || tieneUnidades(u),
  "/permisos/bandeja-vacaciones": (u) =>
    administraUath(u) || esJefeArea(u) || esGerente(u) || tieneUnidades(u),
  "/permisos/reporte-vacaciones": (u) => !esJefeArea(u) && !esGerente(u),
  "/permisos/cronograma-vacaciones": (u) =>
    verCronogramaVacaciones({
      esAdmin: esAdmin(u),
      esJefe: tieneUnidades(u),
      esGerente: esGerente(u),
      esAsistenteUATH: esAsistenteUath(u),
      esResponsableUATH: esResponsableUath(u),
    }),
  "/permisos/mis-permisos-jefe": todos,
  "/permisos/mis-vacaciones": todos,
  "/auditoria": esAdmin,
  // Mismo criterio que requireAccesoBiometricos en el backend.
  // "/horario" (Horario temporal) oculto hasta nuevo aviso.
  ...Object.fromEntries(["", "/asistencia", "/marcaciones", "/mapeo", "/dispositivos"]
    .map((r) => [`/biometricos${r}`, gestionaPermisos])),
};
const RUTAS_SERVIDOR = { "/servidor/permisos": todos, "/servidor/vacaciones": todos };
const RUTAS_COMUNES = { "/servidor/acciones": todos, "/permisos/mi-certificado": todos };

const esServidor = (u) => u?.tipo_usuario === "SERVIDOR";
// El enrutador no distingue mayúsculas ni la barra final.
const normalizar = (ruta) => ruta.toLowerCase().replace(/\/+$/, "");

/** ¿Puede esta persona abrir la página? Una ruta desconocida se niega. */
export function puedeVerRuta(user, ruta) {
  if (!user) return false;
  const rutas = { ...RUTAS_COMUNES, ...(esServidor(user) ? RUTAS_SERVIDOR : RUTAS_FIRMANTE) };
  const clave = normalizar(ruta);
  return Object.hasOwn(rutas, clave) && rutas[clave](user) === true;
}

/** Página a la que llega cada persona al entrar, o al abrir una que no le corresponde. */
export function rutaInicial(user) {
  if (esServidor(user)) return "/servidor/permisos";
  return esJefeArea(user) ? "/permisos/bandeja" : "/dashboard";
}

const RUTAS_NOTIFICACION = {
  RECEPCION: ["/servidor/acciones"],
  FIRMA: ["/acciones"],
  PERMISO: ["/servidor/permisos", "/permisos/bandeja", "/permisos/gestion", "/permisos/mis-permisos-jefe"],
  VACACION: ["/servidor/vacaciones", "/permisos/bandeja-vacaciones", "/permisos/mis-vacaciones"],
  CRONOGRAMA: ["/servidor/vacaciones", "/permisos/mis-vacaciones"],
};

/** A dónde lleva una notificación: la primera página que la persona puede abrir. */
export function rutaParaCategoria(categoria, user) {
  return RUTAS_NOTIFICACION[categoria]?.find((r) => puedeVerRuta(user, r)) ?? null;
}
