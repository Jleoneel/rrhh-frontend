import { Outlet, useLocation } from "react-router-dom";
import { Suspense, useState } from "react";
import Sidebar from "../Layout/Sidebar";
import Header from "../Layout/Header";
import NotificacionesToaster from "../../../features/notificaciones/components/NotificacionesToaster";
import { NotificacionesProvider } from "../../../features/notificaciones/context/NotificacionesProvider";
import AvisoCertificadoP12 from "./AvisoCertificadoP12";
import CambioPasswordObligatorio from "./CambioPasswordObligatorio";
import { useAuth } from "../../../features/auth/AuthContext";

export default function MainLayout() {
  const { user } = useAuth();
  const location = useLocation();
  // 01B.4C (D-08): con el cambio de contraseña pendiente la sesión solo puede
  // cambiarla o cerrarse; la página no se monta (sus peticiones recibirían 403).
  const restringida = user?.debe_cambiar_password === true;
  const [headerConfig, setHeaderConfig] = useState({
    title: "Dashboard",
    showNewAction: false,
    onNewAction: null,
  });

  return (
    <NotificacionesProvider>
      <div className="flex h-screen bg-gray-100">
        <Sidebar />

        <div className="flex flex-col flex-1 min-w-0">
          <Header
            title={headerConfig.title}
            showNewAction={headerConfig.showNewAction}
            onNuevaAccion={headerConfig.onNewAction}
          />

          <main className="flex-1 p-6 overflow-y-auto">
            {/* pasamos setter a las páginas */}
            {!restringida && (
              <Suspense fallback={<p className="text-gray-500">Cargando…</p>}>
                <div key={location.pathname} className="animate-page-enter">
                  <Outlet context={{ setHeaderConfig }} />
                </div>
              </Suspense>
            )}
          </main>
        </div>

        <NotificacionesToaster />
        <AvisoCertificadoP12 />
        <CambioPasswordObligatorio />
      </div>
    </NotificacionesProvider>
  );
}
