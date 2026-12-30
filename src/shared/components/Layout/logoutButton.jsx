import { LogOut } from "lucide-react";
import { useAuth } from "../../../features/auth/AuthContext";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import { CIERRE, avisoCierreNoConfirmado, avisoCierreSoloLocal } from "../../../features/auth/cierreSesion";

const MySwal = withReactContent(Swal);

export default function LogoutButton({ expanded = true }) {
  const { logout, cerrarSoloEnEsteEquipo, user } = useAuth();

  const handleLogout = async () => {
    const result = await MySwal.fire({
      title: <span className="text-xl font-bold">¿Cerrar sesión?</span>,
      html: (
        <div className="text-center">
          <p className="mb-2">Vas a salir del sistema de Talento Humano</p>
          {user && (
            <p className="text-sm text-gray-400">
              Usuario: <span className="font-semibold">{user.nombre}</span>
            </p>
          )}
        </div>
      ),
      icon: "question",
      iconColor: "#3b82f6",
      showCancelButton: true,
      confirmButtonText: (
        <div className="flex items-center gap-2">
          <LogOut size={16} />
          <span>Sí, salir</span>
        </div>
      ),
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      background: "#1f2937",
      color: "#f9fafb",
      showClass: {
        popup: "animate__animated animate__fadeInDown animate__faster"
      },
      hideClass: {
        popup: "animate__animated animate__fadeOutUp animate__faster"
      },
      buttonsStyling: true,
      reverseButtons: true,
      customClass: {
        confirmButton: "rounded-lg px-6 py-2 font-medium",
        cancelButton: "rounded-lg px-6 py-2 font-medium",
        popup: "rounded-xl border border-gray-700"
      }
    });

    if (result.isConfirmed) {
      // Mostrar loading antes de cerrar
      MySwal.fire({
        title: "Cerrando sesión...",
        text: "Por favor espera",
        allowOutsideClick: false,
        didOpen: () => {
          MySwal.showLoading();
        }
      });
      
      // 01B.3 (T3): el servidor cierra solo esta sesión. Sin confirmación,
      // la sesión local se conserva y el usuario decide qué hacer.
      for (;;) {
        const { resultado, vence } = await logout();
        MySwal.close();
        if (resultado !== CIERRE.NO_CONFIRMADO) return;
        const aviso = avisoCierreNoConfirmado(vence);
        const decision = await MySwal.fire({
          icon: "warning",
          title: aviso.titulo,
          text: aviso.texto,
          showCancelButton: true,
          showDenyButton: true,
          confirmButtonText: "Reintentar",
          denyButtonText: "Borrar solo en este equipo",
          cancelButtonText: "Seguir en el sistema",
          confirmButtonColor: "#3b82f6",
          denyButtonColor: "#ef4444",
          cancelButtonColor: "#6b7280",
          allowOutsideClick: false,
        });
        if (decision.isConfirmed) {
          MySwal.fire({
            title: "Cerrando sesión...",
            text: "Por favor espera",
            allowOutsideClick: false,
            didOpen: () => MySwal.showLoading(),
          });
          continue;
        }
        if (decision.isDenied) {
          const local = avisoCierreSoloLocal(vence);
          cerrarSoloEnEsteEquipo();
          await MySwal.fire({
            icon: "info",
            title: local.titulo,
            text: local.texto,
            confirmButtonColor: "#3b82f6",
          });
        }
        return;
      }
    }
  };

  // Estilo diferente si está contraído
  if (!expanded) {
    return (
      <button
        onClick={handleLogout}
        className="p-2.5 text-red-400/80 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
        title="Cerrar sesión"
      >
        <LogOut size={18} />
      </button>
    );
  }

  // Estilo expandido: una fila discreta, igual de sobria que el resto del
  // menú — el color rojo tenue basta para distinguirla, sin más adornos.
  return (
    <button
      onClick={handleLogout}
      className="w-full flex items-center gap-3 px-3 py-2.5 text-red-400/80 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
    >
      <LogOut size={17} />
      <span className="text-sm font-medium">Cerrar sesión</span>
    </button>
  );
}