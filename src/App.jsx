import { lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./features/auth/pages/Login";
import MainLayout from "./shared/components/Layout/MainLayout";
import ProtectedRoute from "./features/auth/ProtectedRoute";

// Cada página se descarga al entrar en ella (N-20). La espera se muestra en
// MainLayout; si hubo un despliegue entretanto, ver main.jsx.
const Dashboard = lazy(() => import("./features/dashboard/pages/Dashboard"));
const AccionesList = lazy(() => import("./features/acciones/pages/AccionesList"));
const GestionUsuarios = lazy(() => import("./features/firmantes/components/GestionFirmantes"));
const Distributivo = lazy(() => import("./features/distributivo/pages/Distributivo"));
const PermisosServidor = lazy(() => import("./features/permisos/pages/PermisosServidor"));
const GestionPermisos = lazy(() => import("./features/permisos/pages/GestionPermisos"));
const PermisosFirmante = lazy(() => import("./features/permisos/pages/PermisosFirmante"));
const BandejaJefe = lazy(() => import("./features/permisos/pages/BandejaJefe"));
const GestionJefes = lazy(() => import("./features/permisos/pages/GestionJefes"));
const ReportePermisos = lazy(() => import("./features/permisos/pages/ReportePermisos"));
const VacacionesServidor = lazy(() => import("./features/permisos/pages/vacaciones/VacacionesServidor"));
const BandejaVacaciones = lazy(() => import("./features/permisos/pages/vacaciones/BandejaVacaciones"));
const ReporteVacaciones = lazy(() => import("./features/permisos/pages/vacaciones/ReporteVacaciones"));
const VacacionesFirmante = lazy(() => import("./features/permisos/pages/vacaciones/VacacionesFirmante"));
const MiCertificado = lazy(() => import("./features/permisos/pages/MiCertificado"));
const CronogramaVacaciones = lazy(() => import("./features/permisos/pages/CronogramaVacaciones"));
const AccionesRecepcionServidor = lazy(() => import("./features/acciones/pages/AccionesRecepcionServidor"));
const PanelBiometricos = lazy(() => import("./features/biometricos/pages/PanelBiometricos"));
const AsistenciaDiaria = lazy(() => import("./features/biometricos/pages/AsistenciaDiaria"));
const Marcaciones = lazy(() => import("./features/biometricos/pages/Marcaciones"));
const MapeoIds = lazy(() => import("./features/biometricos/pages/MapeoIds"));
const Dispositivos = lazy(() => import("./features/biometricos/pages/Dispositivos"));
const HorarioTemporal = lazy(() => import("./features/biometricos/pages/HorarioTemporal"));
const Auditoria = lazy(() => import("./features/auditoria/pages/Auditoria"));

export default function App() {
  return (
    <Routes>
      {/* RUTA PÚBLICA */}
      <Route path="/login" element={<Login />} />

      {/* Quién abre cada página: shared/auth/accesoRutas.js */}
      {/* RUTAS FIRMANTES — Personal UATH */}
      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/acciones" element={<AccionesList />} />
        <Route path="/GestionUsuarios" element={<GestionUsuarios />} />
        <Route path="/AdjuntarDistributivo" element={<Distributivo />} />
        {<Route path="/permisos/gestion" element={<GestionPermisos />} />}
        <Route path="/permisos/bandeja" element={<BandejaJefe />} />
        <Route path="/permisos/mis-permisos-jefe" element={<PermisosFirmante />} />
        <Route path="/permisos/jefes" element={<GestionJefes />} />
        <Route path="/permisos/reporte" element={<ReportePermisos />} />
        <Route path="/permisos/bandeja-vacaciones" element={<BandejaVacaciones />} />
        <Route path="/permisos/reporte-vacaciones" element={<ReporteVacaciones />} />
        <Route path="/permisos/mis-vacaciones" element={<VacacionesFirmante />} />
        <Route path="/permisos/cronograma-vacaciones" element={<CronogramaVacaciones />} />
        <Route path="/biometricos" element={<Navigate to="/biometricos/panel" replace />} />
        <Route path="/biometricos/panel" element={<PanelBiometricos />} />
        <Route path="/biometricos/asistencia" element={<AsistenciaDiaria />} />
        <Route path="/biometricos/marcaciones" element={<Marcaciones />} />
        <Route path="/biometricos/mapeo" element={<MapeoIds />} />
        <Route path="/biometricos/dispositivos" element={<Dispositivos />} />
        <Route path="/biometricos/horario" element={<HorarioTemporal />} />
        <Route path="/auditoria" element={<Auditoria />} />
      </Route>

      {/* RUTAS SERVIDORES */}
      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        {<Route path="/servidor/permisos" element={<PermisosServidor />} />}
        <Route path="/servidor/vacaciones" element={<VacacionesServidor />} />
      </Route>

      {/* RUTAS PARA TODOS LOS USUARIOS AUTENTICADOS — incluye a firmantes
          que también existen como servidor con la misma cédula (ej. un
          Jefe de Área a quien también se le hace una Acción de Personal) */}
      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/permisos/mi-certificado" element={<MiCertificado />} />
        <Route
          path="/servidor/acciones"
          element={<AccionesRecepcionServidor />}
        />
      </Route>

      {/* Redirección según tipo de usuario */}
      <Route path="/" element={<Navigate to="/login" />} />
      <Route path="*" element={<Navigate to="/login" />} />
    </Routes>
  );
}
