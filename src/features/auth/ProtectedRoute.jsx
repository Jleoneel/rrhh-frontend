import { useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { useAuth } from "./AuthContext";
import { puedeVerRuta, rutaInicial } from "../../shared/auth/accesoRutas";

// Explica a la persona que no puede abrir la página y, al cerrar el aviso, la
// lleva a su pantalla. En ese orden: los avisos de la pantalla de destino
// taparían este.
function SinAcceso({ destino }) {
  const navigate = useNavigate();

  useEffect(() => {
    let abierto = true;
    Swal.fire({
      icon: "warning",
      title: "Sin acceso",
      text: "Su cargo no tiene acceso a esta página. Lo llevaremos a su pantalla principal.",
      confirmButtonText: "Entendido",
      confirmButtonColor: "#3b82f6",
    }).then(() => {
      if (!abierto) return;
      abierto = false;
      navigate(destino, { replace: true });
    });
    return () => {
      if (!abierto) return;
      abierto = false;
      Swal.close();
    };
  }, [destino, navigate]);

  return null;
}

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const { pathname } = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!puedeVerRuta(user, pathname)) {
    return <SinAcceso destino={rutaInicial(user)} />;
  }

  return children;
};

export default ProtectedRoute;
