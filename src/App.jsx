import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./features/auth/pages/Login";
import Dashboard from "./features/dashboard/pages/Dashboard";
import MainLayout from "./shared/components/Layout/MainLayout";
import ProtectedRoute from "./features/auth/ProtectedRoute";
import AccionesList from "./features/acciones/pages/AccionesList";
import GestionUsuarios from "./features/firmantes/components/GestionFirmantes";
import Distributivo from "./features/distributivo/pages/Distributivo";
import PermisosServidor from "./features/permisos/pages/PermisosServidor";
import GestionPermisos from "./features/permisos/pages/GestionPermisos";
import PermisosFirmante from "./features/permisos/pages/PermisosFirmante";
import BandejaJefe from "./features/permisos/pages/BandejaJefe";
import GestionJefes from "./features/permisos/pages/GestionJefes";
import ReportePermisos from "./features/permisos/pages/ReportePermisos";
import VacacionesServidor from "./features/permisos/pages/vacaciones/VacacionesServidor";
import BandejaVacaciones from "./features/permisos/pages/vacaciones/BandejaVacaciones";
import ReporteVacaciones from "./features/permisos/pages/vacaciones/ReporteVacaciones";
import VacacionesFirmante from "./features/permisos/pages/vacaciones/VacacionesFirmante";
import MiCertificado from "./features/permisos/pages/MiCertificado";
import CronogramaVacaciones from "./features/permisos/pages/CronogramaVacaciones";
import AccionesRecepcionServidor from "./features/acciones/pages/AccionesRecepcionServidor";
import PanelBiometricos from "./features/biometricos/pages/PanelBiometricos";
import AsistenciaDiaria from "./features/biometricos/pages/AsistenciaDiaria";
import Marcaciones from "./features/biometricos/pages/Marcaciones";
import MapeoIds from "./features/biometricos/pages/MapeoIds";
import Dispositivos from "./features/biometricos/pages/Dispositivos";
import HorarioTemporal from "./features/biometricos/pages/HorarioTemporal";
import Auditoria from "./features/auditoria/pages/Auditoria";


export default function App() {
  return (
    <Routes>
      {/* RUTA PÚBLICA */}
      <Route path="/login" element={<Login />} />

      {/* RUTAS FIRMANTES — Personal UATH */}
      <Route
        element={
          <ProtectedRoute soloFirmante>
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
          <ProtectedRoute soloServidor>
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
