import { useEffect, useState, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Users,
  Clock,
  Search,
  Plus,
  RefreshCw,
  Loader2,
  CheckCircle,
  XCircle,
  ChevronDown,
  Settings,
  Building2,
  Calendar,
  TrendingUp,
  AlertCircle,
  X,
  FileSpreadsheet,
  Mail,
  Pencil,
  History,
  UserPlus,
  Power,
} from "lucide-react";
import Swal from "sweetalert2";
import api from "../../../shared/api/axios";
import {
  getUsuariosServidor,
  crearUsuarioServidor,
  getSaldos,
  crearSaldo,
  actualizarSaldo,
  getHistorialMovimientos,
  resetPasswordServidor,
  toggleActivoServidor,
} from "../hooks/permisos.uath.service";
import SelectPremium from "../../../shared/components/Layout/SelectPremiun";
import ServidorManualModal from "../../../shared/components/servidores/ServidorManualModal";
import { horasADias } from "../../../shared/utils/horasADias";
import StatCard from "../../../shared/components/ui/StatCard";
import PageNumbers from "../../../shared/components/ui/PageNumbers";
import {
  avisoCuentaVinculada,
  mostrarCredencialTemporal,
  textoEstadoCredencial,
  tituloCredencialServidor,
  ofrecerRecuperacionVinculada,
  restablecerConConfirmacion,
} from "../../../shared/auth/credencialTemporal";

const TABS = [
  { id: "usuarios", label: "Usuarios Servidor", icon: Users },
  { id: "saldos", label: "Saldos", icon: Clock },
];

const TIPO_MOVIMIENTO_LABEL = {
  INICIALIZACION: "Asignación",
  AJUSTE: "Corrección manual",
  DESCUENTO: "Descuento",
};

const TIPO_MOVIMIENTO_BADGE = {
  INICIALIZACION: "bg-green-100 text-green-700",
  AJUSTE: "bg-amber-100 text-amber-700",
  DESCUENTO: "bg-red-100 text-red-700",
};

export default function GestionPermisos() {
  const { setHeaderConfig } = useOutletContext();

  useEffect(() => {
    setHeaderConfig({
      title: "Gestión de Permisos",
      showNewAction: false,
      onNewAction: null,
    });
  }, [setHeaderConfig]);

  const [tab, setTab] = useState("usuarios");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalServidores, setTotalServidores] = useState(0);
  const [conUsuario, setConUsuario] = useState(0);
  const [sinUsuario, setSinUsuario] = useState(0);
  const [loadingTabla, setLoadingTabla] = useState(false);

  // Datos
  const [servidores, setServidores] = useState([]);
  const [saldos, setSaldos] = useState([]);
  const [todosServidores, setTodosServidores] = useState([]);

  // Filtros
  const [search, setSearch] = useState("");
  const [filtroUsuario, setFiltroUsuario] = useState("todos");
  const [mostrarTodosServidores, setMostrarTodosServidores] = useState(false);
  const [togglingActivoServidorId, setTogglingActivoServidorId] =
    useState(null);
  const [searchSaldos, setSearchSaldos] = useState("");
  const [pageSaldos, setPageSaldos] = useState(1);
  const [limitSaldos, setLimitSaldos] = useState(10);

  // Modales
  const [modalSaldo, setModalSaldo] = useState(false);
  const [modalHistorial, setModalHistorial] = useState(null);
  const [historialMovimientos, setHistorialMovimientos] = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);

  // El detalle de movimientos se pide aparte, solo al abrir el historial de
  // un servidor puntual — el listado de saldos ya no trae el historial
  // completo de todos los servidores (ver GET /permisos/saldos).
  const abrirModalHistorial = async (s) => {
    setModalHistorial(s);
    setHistorialMovimientos([]);
    setCargandoHistorial(true);
    try {
      setHistorialMovimientos(await getHistorialMovimientos(s.servidor_id));
    } catch {
      setHistorialMovimientos([]);
    } finally {
      setCargandoHistorial(false);
    }
  };
  const [modalUsuario, setModalUsuario] = useState(false);
  const [servidorSeleccionado, setServidorSeleccionado] = useState(null);
  const [submittingReset, setSubmittingReset] = useState(false);
  const [modalEditarServidor, setModalEditarServidor] = useState(false);
  const [servidorIdEditar, setServidorIdEditar] = useState(null);
  const [modalCrearServidor, setModalCrearServidor] = useState(false);

  // Filtro de búsqueda para select de servidores
  const [filtroSelectServidor, setFiltroSelectServidor] = useState("");

  const [formSaldo, setFormSaldo] = useState({
    servidor_id: "",
    dias: 15,
    descripcion: "",
    fecha_ingreso: "",
  });

  // Editar saldo (corrección de un saldo ya asignado)
  const [modalEditarSaldo, setModalEditarSaldo] = useState(false);
  const [saldoEditando, setSaldoEditando] = useState(null);
  const [formEditarSaldo, setFormEditarSaldo] = useState({
    diasTotales: 0,
    diasUsadas: 0,
    descripcion: "",
  });
  const [savingEditarSaldo, setSavingEditarSaldo] = useState(false);

  // Funciones de paginación y filtros
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
      cargarServidores({ page: newPage, limit, search, filtro: filtroUsuario });
    }
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    setPage(1);
    cargarServidores({
      page: 1,
      limit: newLimit,
      search,
      filtro: filtroUsuario,
    });
  };

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
    cargarServidores({ page: 1, limit, search: value, filtro: filtroUsuario });
  };

  const handleFiltro = (value) => {
    setFiltroUsuario(value);
    setPage(1);
    cargarServidores({ page: 1, limit, search, filtro: value });
  };

  const handleToggleMostrarTodosServidores = (todas) => {
    setMostrarTodosServidores(todas);
    setPage(1);
    cargarServidores({ page: 1, limit, search, filtro: filtroUsuario, todas });
  };

  const cargarServidores = async (params = {}) => {
    setLoadingTabla(true);
    try {
      const result = await getUsuariosServidor({
        page: params.page || page,
        limit: params.limit || limit,
        search: params.search !== undefined ? params.search : search,
        filtro: params.filtro !== undefined ? params.filtro : filtroUsuario,
        todas:
          params.todas !== undefined ? params.todas : mostrarTodosServidores,
      });
      setServidores(result.data);
      setTotalPages(result.totalPages);
      setTotalServidores(result.total);
      setConUsuario(result.con_usuario);
      setSinUsuario(result.sin_usuario);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTabla(false);
    }
  };

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [sal, todosR] = await Promise.all([
        getSaldos(),
        api.get("/permisos/usuarios-servidor?limit=1000").then((r) => r.data),
      ]);
      setSaldos(sal);
      setTodosServidores(todosR.data || []);
      await cargarServidores({ page: 1 });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(
    () => ({
      total: totalServidores,
      conUsuario,
      sinUsuario,
      conSaldo: saldos.length,
    }),
    [totalServidores, conUsuario, sinUsuario, saldos],
  );

  // 01B.4C (D-08, P4-08): el sistema genera la credencial temporal (72 h);
  // se muestra una sola vez y no se conserva en la pantalla.
  const handleCrearUsuario = async () => {
    try {
      const data = await crearUsuarioServidor({
        servidor_id: servidorSeleccionado.servidor_id,
      });
      setModalUsuario(false);
      await mostrarCredencialTemporal(Swal, data, {
        titulo: "Usuario creado",
        titular: servidorSeleccionado.nombres,
      });
      cargarDatos();
    } catch (err) {
      // 01B.4C, B-01 (I1): persona con cuenta de firmante → sin cuenta nueva;
      // se informa del procedimiento y, si procede, se ofrece la recuperación.
      const aviso = avisoCuentaVinculada(err);
      if (aviso) {
        setModalUsuario(false);
        // B-01.1: la recuperación pasa por la misma confirmación que el
        // restablecimiento ordinario (cuenta afectada y efectos) antes de emitir.
        await ofrecerRecuperacionVinculada(Swal, aviso, servidorSeleccionado, { emitir: emitirCredencial });
        return;
      }
      Swal.fire({
        icon: "error",
        title: "Error",
        text: err.response?.data?.message || "Error creando usuario",
        confirmButtonColor: "#ef4444",
      });
    }
  };

  const handleCrearCuentasMasivo = async () => {
    const confirm = await Swal.fire({
      title: "¿Crear cuentas masivamente?",
      text: "Se crearán cuentas para todos los servidores que no tienen acceso. Quedarán pendientes de entrega: al entregar el acceso a cada servidor, genere su credencial temporal (vigente 72 horas).",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Sí, crear cuentas",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#3b82f6",
      cancelButtonColor: "#6b7280",
    });

    if (!confirm.isConfirmed) return;

    Swal.fire({
      title: "Creando cuentas",
      html: `
        <div class="flex flex-col items-center gap-4 py-4">
          <div class="relative">
            <div class="w-16 h-16 border-4 border-blue-200 rounded-full"></div>
            <div class="absolute top-0 left-0 w-16 h-16 border-4 border-blue-600 rounded-full animate-spin border-t-transparent"></div>
          </div>
          <div>
            <p class="font-medium text-gray-800">Creando cuentas de acceso...</p>
            <p class="text-sm text-gray-500 mt-1">Por favor espere, esto puede tomar unos segundos</p>
          </div>
        </div>
      `,
      allowOutsideClick: false,
      showConfirmButton: false,
      background: "#ffffff",
    });

    try {
      const { data } = await api.post("/auth/crear-cuentas-masivo");
      Swal.fire({
        icon: "success",
        title: "¡Listo!",
        text: data.message,
        confirmButtonColor: "#3b82f6",
      });
      cargarDatos();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: err.response?.data?.message || "No se pudo completar",
        confirmButtonColor: "#ef4444",
      });
    }
  };

  // 01B.4C (D-08, P4-09): ya no se restablece a la cédula (C-H1). Se genera
  // una credencial temporal aleatoria; también sirve para entregar el acceso
  // de las cuentas pendientes de la creación masiva.
  const handleResetPassword = async (servidor) => {
    await restablecerConConfirmacion(Swal, servidor, { emitir: emitirCredencial });
  };

  // Emisión: solo se invoca desde restablecerConConfirmacion, tras la
  // confirmación expresa del operador (restablecimiento o recuperación, B-01.1).
  const emitirCredencial = async (servidor) => {
    setSubmittingReset(true);
    try {
      const data = await resetPasswordServidor(servidor.servidor_id);
      await mostrarCredencialTemporal(Swal, data, {
        titulo: tituloCredencialServidor(data),
        titular: servidor.nombres,
      });
      cargarDatos();
    } catch (err) {
      const aviso = avisoCuentaVinculada(err);
      if (aviso) {
        Swal.fire({ icon: aviso.icon, title: aviso.title, text: aviso.text, confirmButtonColor: "#3b82f6" });
        return;
      }
      Swal.fire({
        icon: "error",
        title: "Error",
        text:
          err.response?.data?.message || "No se pudo generar la credencial temporal",
        confirmButtonColor: "#ef4444",
      });
    } finally {
      setSubmittingReset(false);
    }
  };

  const handleToggleActivoServidor = async (servidor) => {
    const estaActivo = servidor.activo !== false;

    if (estaActivo) {
      const confirm = await Swal.fire({
        title: "¿Dar de baja a este servidor?",
        html: `
          <div class="text-left">
            <p class="text-gray-600 mb-2">Servidor:</p>
            <p class="font-semibold text-gray-900">${servidor.nombres}</p>
            <p class="text-sm text-gray-500 mt-2">${servidor.cedula}</p>
            <div class="mt-4 p-3 bg-red-50 rounded-lg border border-red-200">
              <p class="text-xs text-red-700">
                Úsalo cuando la persona fue despedida o se retiró del
                hospital. No podrá iniciar sesión en el sistema ni se le
                podrán crear nuevas Acciones de Personal. Puedes reactivarlo
                después si fue un error.
              </p>
            </div>
          </div>
        `,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Sí, dar de baja",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#ef4444",
        cancelButtonColor: "#6b7280",
      });
      if (!confirm.isConfirmed) return;
    }

    setTogglingActivoServidorId(servidor.servidor_id);
    try {
      await toggleActivoServidor(servidor.servidor_id, !estaActivo);
      Swal.fire({
        toast: true,
        icon: "success",
        text: estaActivo ? "Servidor dado de baja" : "Servidor reactivado",
        timer: 2200,
        showConfirmButton: false,
        position: "top-end",
      });
      cargarServidores({ page, limit, search, filtro: filtroUsuario });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text:
          err.response?.data?.message ||
          "No se pudo actualizar el estado del servidor",
        confirmButtonColor: "#ef4444",
      });
    } finally {
      setTogglingActivoServidorId(null);
    }
  };

  const handleCrearSaldo = async () => {
    if (!formSaldo.servidor_id || !formSaldo.dias) {
      Swal.fire({
        toast: true,
        icon: "warning",
        title: "Campos incompletos",
        text: "Completa todos los campos",
        timer: 2000,
        showConfirmButton: false,
        position: "top-end",
      });
      return;
    }
    try {
      await crearSaldo(formSaldo);
      Swal.fire({
        toast: true,
        icon: "success",
        title: "¡Saldo asignado!",
        text: "Saldo asignado correctamente",
        timer: 2000,
        showConfirmButton: false,
        position: "top-end",
      });
      setModalSaldo(false);
      setFormSaldo({
        servidor_id: "",
        dias: 15,
        descripcion: "",
        fecha_ingreso: "",
      });
      setFiltroSelectServidor("");
      cargarDatos();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: err.response?.data?.message || "Error asignando saldo",
        confirmButtonColor: "#ef4444",
      });
    }
  };

  const handleAbrirEditarSaldo = (s) => {
    setSaldoEditando(s);
    setFormEditarSaldo({
      diasTotales: parseFloat(s.horas_totales) / 8,
      diasUsadas: parseFloat(s.horas_usadas) / 8,
      descripcion: "",
    });
    setModalEditarSaldo(true);
  };

  const handleGuardarEditarSaldo = async () => {
    if (
      formEditarSaldo.diasTotales === "" ||
      formEditarSaldo.diasUsadas === "" ||
      Number.isNaN(parseFloat(formEditarSaldo.diasTotales)) ||
      Number.isNaN(parseFloat(formEditarSaldo.diasUsadas))
    ) {
      Swal.fire({
        toast: true,
        icon: "warning",
        title: "Campos incompletos",
        text: "Completa el total y las horas usadas",
        timer: 2000,
        showConfirmButton: false,
        position: "top-end",
      });
      return;
    }
    if (
      parseFloat(formEditarSaldo.diasUsadas) >
      parseFloat(formEditarSaldo.diasTotales)
    ) {
      Swal.fire({
        toast: true,
        icon: "warning",
        title: "Datos inconsistentes",
        text: "Las usadas no pueden superar el total",
        timer: 2500,
        showConfirmButton: false,
        position: "top-end",
      });
      return;
    }

    setSavingEditarSaldo(true);
    try {
      await actualizarSaldo(saldoEditando.id, {
        horas_totales: parseFloat(formEditarSaldo.diasTotales) * 8,
        horas_usadas: parseFloat(formEditarSaldo.diasUsadas) * 8,
        descripcion: formEditarSaldo.descripcion || undefined,
      });
      Swal.fire({
        toast: true,
        icon: "success",
        title: "¡Saldo corregido!",
        timer: 2000,
        showConfirmButton: false,
        position: "top-end",
      });
      setModalEditarSaldo(false);
      setSaldoEditando(null);
      cargarDatos();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: err.response?.data?.message || "Error corrigiendo saldo",
        confirmButtonColor: "#ef4444",
      });
    } finally {
      setSavingEditarSaldo(false);
    }
  };

  const handleImportarPosicional = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xls,.xlsx";
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);

      const confirm = await Swal.fire({
        title: "¿Importar distributivo posicional?",
        html: `
        <div class="text-left space-y-4">
          <div class="flex items-center gap-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <div class="p-2 bg-blue-100 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-blue-600"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-4"/><path d="M8 18v-4"/><path d="M16 18v-4"/></svg>
            </div>
            <div class="flex-1">
              <p class="font-semibold text-gray-800">${file.name}</p>
              <p class="text-xs text-gray-500">${fileSizeMB} MB</p>
            </div>
          </div>
          
          <div class="space-y-2">
            <p class="text-sm text-gray-600 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-amber-500"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Se actualizarán los siguientes datos:
            </p>
            <ul class="list-disc list-inside text-sm text-gray-600 space-y-1 ml-4">
              <li>Correo electrónico institucional</li>
              <li>Fecha de ingreso al servicio público</li>
            </ul>
          </div>
          
          <div class="p-3 bg-amber-50 rounded-lg border border-amber-200">
            <p class="text-xs text-amber-700 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><circle cx="12" cy="12" r="10"/></svg>
              <span>Esta acción actualizará los registros existentes. No se puede deshacer.</span>
            </p>
          </div>
        </div>
      `,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Sí, importar archivo",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#3b82f6",
        cancelButtonColor: "#6b7280",
        background: "#ffffff",
        color: "#1f2937",
      });

      if (!confirm.isConfirmed) return;

      Swal.fire({
        title: "Procesando archivo",
        html: `
        <div class="flex flex-col items-center gap-4 py-4">
          <div class="relative">
            <div class="w-16 h-16 border-4 border-blue-200 rounded-full"></div>
            <div class="absolute top-0 left-0 w-16 h-16 border-4 border-blue-600 rounded-full animate-spin border-t-transparent"></div>
          </div>
          <div>
            <p class="font-medium text-gray-800">Importando datos...</p>
            <p class="text-sm text-gray-500 mt-1">Por favor espere, esto puede tomar unos segundos</p>
          </div>
        </div>
      `,
        allowOutsideClick: false,
        showConfirmButton: false,
        background: "#ffffff",
      });

      try {
        const formData = new FormData();
        formData.append("file", file);
        const { data } = await api.post(
          "/distributivo/import-posicional",
          formData,
          {
            headers: { "Content-Type": "multipart/form-data" },
          },
        );

        Swal.fire({
          icon: "success",
          title: "¡Importación completada!",
          html: `
          <div class="text-left space-y-4 mt-4">
            <div class="grid grid-cols-2 gap-3">
              <div class="bg-green-50 rounded-lg p-4 text-center border border-green-200">
                <div class="text-2xl font-bold text-green-600">${data.actualizados || 0}</div>
                <div class="text-xs text-green-700 font-medium mt-1">Actualizados</div>
              </div>
              <div class="bg-yellow-50 rounded-lg p-4 text-center border border-yellow-200">
                <div class="text-2xl font-bold text-yellow-600">${data.sinEmail || 0}</div>
                <div class="text-xs text-yellow-700 font-medium mt-1">Sin Email</div>
              </div>
              <div class="bg-red-50 rounded-lg p-4 text-center border border-red-200">
                <div class="text-2xl font-bold text-red-600">${data.noEncontrados || 0}</div>
                <div class="text-xs text-red-700 font-medium mt-1">No Encontrados</div>
              </div>
              <div class="bg-blue-50 rounded-lg p-4 text-center border border-blue-200">
                <div class="text-2xl font-bold text-blue-600">${data.total || 0}</div>
                <div class="text-xs text-blue-700 font-medium mt-1">Total Procesados</div>
              </div>
            </div>
            <div class="border-t border-gray-200 pt-3">
              <p class="text-xs text-gray-500 text-center">
                Archivo procesado: <span class="font-medium">${file.name}</span>
              </p>
            </div>
          </div>
        `,
          confirmButtonText: "Aceptar",
          confirmButtonColor: "#3b82f6",
          background: "#ffffff",
          color: "#1f2937",
          width: "500px",
        });

        cargarDatos();
      } catch (err) {
        Swal.fire({
          icon: "error",
          title: "Error en la importación",
          html: `
          <div class="text-left space-y-3 mt-2">
            <div class="flex items-center gap-3 p-3 bg-red-50 rounded-lg border border-red-200">
              <div class="p-2 bg-red-100 rounded-lg">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-red-600"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              </div>
              <div class="flex-1">
                <p class="font-semibold text-red-800">No se pudo completar la importación</p>
                <p class="text-sm text-red-600 mt-1">${err.response?.data?.message || "Error desconocido"}</p>
              </div>
            </div>
            <p class="text-xs text-gray-500 text-center">
              Verifique que el archivo tenga el formato correcto y contenga las columnas necesarias.
            </p>
          </div>
        `,
          confirmButtonText: "Entendido",
          confirmButtonColor: "#ef4444",
          background: "#ffffff",
          color: "#1f2937",
        });
      }
    };
    input.click();
  };

  const saldosFiltrados = useMemo(() => {
    if (!searchSaldos.trim()) return saldos;
    const searchLower = searchSaldos.toLowerCase();
    return saldos.filter(
      (s) =>
        s.nombres?.toLowerCase().includes(searchLower) ||
        s.cedula?.toLowerCase().includes(searchLower),
    );
  }, [saldos, searchSaldos]);

  // Saldos se carga completo de una vez (sin paginación server-side), así
  // que la paginación es client-side sobre el array ya filtrado.
  useEffect(() => {
    setPageSaldos(1);
  }, [searchSaldos]);

  const totalPagesSaldos = Math.max(
    1,
    Math.ceil(saldosFiltrados.length / limitSaldos),
  );

  const saldosPaginados = useMemo(() => {
    const inicio = (pageSaldos - 1) * limitSaldos;
    return saldosFiltrados.slice(inicio, inicio + limitSaldos);
  }, [saldosFiltrados, pageSaldos, limitSaldos]);

  const handlePageChangeSaldos = (newPage) => {
    if (newPage >= 1 && newPage <= totalPagesSaldos) {
      setPageSaldos(newPage);
    }
  };

  const handleLimitChangeSaldos = (newLimit) => {
    setLimitSaldos(newLimit);
    setPageSaldos(1);
  };

  const opcionesServidores = useMemo(() => {
    // Solo mostrar opciones si hay 5+ caracteres de búsqueda
    if (filtroSelectServidor.length < 5) {
      return [];
    }

    const searchLower = filtroSelectServidor.toLowerCase();
    return todosServidores
      .filter(
        (s) =>
          s.cedula.toLowerCase().includes(searchLower) ||
          s.nombres.toLowerCase().includes(searchLower),
      )
      .map((s) => ({
        value: s.servidor_id,
        label: `${s.nombres} — ${s.cedula}`,
      }));
  }, [filtroSelectServidor, todosServidores]);

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="p-4 bg-linear-to-br from-blue-600 to-blue-700 rounded-2xl shadow-xl shadow-blue-200">
                <Settings className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
                  Gestión de Permisos
                </h1>
                <p className="text-gray-500 mt-1">
                  Administración de usuarios y saldos
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setModalCrearServidor(true)}
                className="flex items-center gap-2 px-4 py-3 bg-amber-500 text-white rounded-xl hover:bg-amber-600 transition-all shadow-md text-sm font-medium"
                title="Registrar un servidor que no consta en el distributivo"
              >
                <UserPlus size={16} />
                <span className="hidden sm:inline">Crear servidor</span>
              </button>
              <button
                onClick={handleCrearCuentasMasivo}
                className="flex items-center gap-2 px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all shadow-md text-sm font-medium"
                title="Crear cuentas para todos los servidores"
              >
                <Users size={16} />
                <span className="hidden sm:inline">Crear cuentas masivo</span>
              </button>
              <button
                onClick={handleImportarPosicional}
                className="flex items-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all shadow-md text-sm font-medium"
              >
                <FileSpreadsheet size={16} />
                <span className="hidden sm:inline">Importar Posicional</span>
              </button>
              <button
                onClick={cargarDatos}
                className="p-3 bg-white hover:bg-gray-50 rounded-xl transition-all shadow-md hover:shadow-lg"
                title="Actualizar datos"
              >
                <RefreshCw size={18} className="text-gray-500" />
              </button>
            </div>
          </div>
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <StatCard
              label="Total Servidores"
              value={stats.total}
              icon={Users}
              color="blue"
              onClick={() => {
                setTab("usuarios");
                handleFiltro("todos");
              }}
            />
            <StatCard
              label="Con Usuario"
              value={stats.conUsuario}
              icon={CheckCircle}
              color="green"
              onClick={() => {
                setTab("usuarios");
                handleFiltro("con_usuario");
              }}
            />
            <StatCard
              label="Sin Usuario"
              value={stats.sinUsuario}
              icon={AlertCircle}
              color="yellow"
              onClick={() => {
                setTab("usuarios");
                handleFiltro("sin_usuario");
              }}
            />
            <StatCard
              label="Con Saldo"
              value={stats.conSaldo}
              icon={TrendingUp}
              color="purple"
              onClick={() => setTab("saldos")}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
          <div className="flex border-b border-gray-200 bg-linear-to-r from-gray-50 to-white">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-all duration-200 ${
                    tab === t.id
                      ? "border-b-2 border-blue-600 text-blue-600 bg-blue-50/50"
                      : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <Icon size={16} />
                  {t.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="h-12 w-12 text-blue-600 animate-spin mb-4" />
              <p className="text-gray-500 font-medium">
                Cargando información...
              </p>
            </div>
          ) : (
            <div className="p-6">
              {/* TAB: USUARIOS */}
              {tab === "usuarios" && (
                <div>
                  {/* Filtros */}
                  <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                        placeholder="Buscar por nombre o cédula..."
                        className="w-full border-2 border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      />
                    </div>
                    <div className="relative">
                      <select
                        value={filtroUsuario}
                        onChange={(e) => handleFiltro(e.target.value)}
                        className="border-2 border-gray-200 rounded-xl px-5 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none pr-10 min-w-45 bg-white cursor-pointer"
                      >
                        <option value="todos">Todos los usuarios</option>
                        <option value="con_usuario">Con usuario creado</option>
                        <option value="sin_usuario">Sin usuario</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                    </div>
                    <div className="flex items-center bg-white border-2 border-gray-200 rounded-xl p-1 shadow-sm flex-shrink-0">
                      <button
                        onClick={() => handleToggleMostrarTodosServidores(false)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          !mostrarTodosServidores
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-gray-500 hover:text-gray-700"
                        }`}
                      >
                        Activos
                      </button>
                      <button
                        onClick={() => handleToggleMostrarTodosServidores(true)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          mostrarTodosServidores
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-gray-500 hover:text-gray-700"
                        }`}
                      >
                        Todos
                      </button>
                    </div>
                  </div>

                  {/* Tabla */}
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
                          {[
                            "Servidor",
                            "Cédula",
                            "Unidad",
                            "Correo Institucional",
                            "Fecha Ingreso",
                            "Acciones",
                          ].map((h) => (
                            <th
                              key={h}
                              className="text-left px-6 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {loadingTabla ? (
                          <tr>
                            <td colSpan={6} className="px-6 py-20 text-center">
                              <Loader2 className="h-8 w-8 text-blue-600 animate-spin mx-auto" />
                              <p className="text-gray-500 text-sm mt-2">
                                Cargando servidores...
                              </p>
                            </td>
                          </tr>
                        ) : servidores.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-6 py-20 text-center">
                              <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                              <p className="text-gray-500 font-medium">
                                No se encontraron servidores
                              </p>
                              <p className="text-sm text-gray-400 mt-1">
                                Prueba con otros filtros de búsqueda
                              </p>
                            </td>
                          </tr>
                        ) : (
                          servidores.map((s) => (
                            <tr
                              key={s.servidor_id}
                              className="hover:bg-gray-50 transition-colors group"
                            >
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                                    <span className="text-blue-600 font-semibold text-sm">
                                      {s.nombres?.charAt(0) || "S"}
                                    </span>
                                  </div>
                                  <span className="font-semibold text-gray-900">
                                    {s.nombres}
                                  </span>
                                  {s.activo === false && (
                                    <span className="bg-red-100 text-red-700 border border-red-200 px-2 py-0.5 rounded-lg text-xs font-medium">
                                      Inactivo
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-6 py-4 font-mono text-sm text-gray-600">
                                {s.cedula}
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-1.5">
                                  <Building2
                                    size={14}
                                    className="text-gray-400"
                                  />
                                  <span className="text-sm text-gray-600">
                                    {s.unidad_organica || "—"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-600">
                                {s.email ? (
                                  <span className="flex items-center gap-1">
                                    <Mail size={13} className="text-gray-400" />
                                    {s.email}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">—</span>
                                )}
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-600">
                                {s.fecha_ingreso ? (
                                  new Date(
                                    s.fecha_ingreso + "T12:00:00",
                                  ).toLocaleDateString("es-ES", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                ) : (
                                  <span className="text-gray-400">—</span>
                                )}
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  {!s.usuario_id ? (
                                    <button
                                      onClick={() => {
                                        setServidorSeleccionado(s);
                                        setModalUsuario(true);
                                      }}
                                      className="p-2 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-all hover:scale-110"
                                      title="Crear usuario"
                                    >
                                      <Plus size={16} />
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => handleResetPassword(s)}
                                      disabled={submittingReset}
                                      className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-all hover:scale-110 disabled:opacity-50 disabled:cursor-not-allowed"
                                      title="Generar credencial temporal"
                                    >
                                      <RefreshCw size={16} />
                                    </button>
                                  )}
                                  {/* Solo servidores registrados manualmente
                                      (origen MANUAL) son editables: los que
                                      vienen del distributivo (EXCEL) no. */}
                                  {s.origen === "MANUAL" && (
                                    <button
                                      onClick={() => {
                                        setServidorIdEditar(s.servidor_id);
                                        setModalEditarServidor(true);
                                      }}
                                      className="p-2 bg-amber-50 text-amber-600 hover:bg-amber-100 rounded-lg transition-all hover:scale-110"
                                      title="Editar datos del servidor"
                                    >
                                      <Pencil size={16} />
                                    </button>
                                  )}
                                  {s.estado_credencial && (
                                    <span className="text-xs text-gray-500">
                                      {textoEstadoCredencial(s.estado_credencial)}
                                    </span>
                                  )}
                                  <button
                                    onClick={() => handleToggleActivoServidor(s)}
                                    disabled={
                                      togglingActivoServidorId === s.servidor_id
                                    }
                                    className={`p-2 rounded-lg transition-all hover:scale-110 disabled:opacity-50 disabled:hover:scale-100 ${
                                      s.activo === false
                                        ? "bg-gray-100 text-gray-500 hover:bg-gray-200"
                                        : "bg-red-50 text-red-600 hover:bg-red-100"
                                    }`}
                                    title={
                                      s.activo === false
                                        ? "Reactivar servidor"
                                        : "Dar de baja (despedido/retirado)"
                                    }
                                  >
                                    <Power size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Paginación */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-200">
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-500">
                          Mostrando{" "}
                          <b className="text-gray-900">{servidores.length}</b>{" "}
                          de <b className="text-gray-900">{totalServidores}</b>{" "}
                          servidores
                        </span>
                        <select
                          value={limit}
                          onChange={(e) =>
                            handleLimitChange(Number(e.target.value))
                          }
                          className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white"
                        >
                          <option value={10}>10 por página</option>
                          <option value={25}>25 por página</option>
                          <option value={50}>50 por página</option>
                        </select>
                      </div>

                      <PageNumbers
                        page={page}
                        totalPages={totalPages}
                        onPageChange={handlePageChange}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* TAB: SALDOS */}
              {tab === "saldos" && (
                <div>
                  <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="relative flex-1">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                      <input
                        type="text"
                        value={searchSaldos}
                        onChange={(e) => setSearchSaldos(e.target.value)}
                        placeholder="Buscar por nombre o cédula..."
                        className="w-full border-2 border-gray-200 rounded-xl pl-11 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      />
                    </div>
                    <button
                      onClick={() => {
                        setModalSaldo(true);
                        setFiltroSelectServidor("");
                      }}
                      className="flex items-center justify-center gap-2 px-5 py-3 bg-linear-to-r from-blue-600 to-blue-700 text-white rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg hover:shadow-xl"
                    >
                      <Plus size={16} /> Asignar saldo
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
                          {[
                            "Servidor",
                            "Cédula",
                            "Unidad",
                            "Total",
                            "Usadas",
                            "Disponibles",
                            "Año",
                            "Historial",
                            "Acciones",
                          ].map((h) => (
                            <th
                              key={h}
                              className="text-left px-6 py-4 text-xs font-semibold text-gray-700 uppercase tracking-wider"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {saldosFiltrados.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-6 py-20 text-center">
                              <Clock className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                              <p className="text-gray-500 font-medium">
                                {searchSaldos.trim()
                                  ? "No se encontraron saldos"
                                  : "No hay saldos asignados"}
                              </p>
                              <p className="text-sm text-gray-400 mt-1">
                                {searchSaldos.trim()
                                  ? "Prueba con otro nombre o cédula"
                                  : "Asigna saldos usando el botón superior"}
                              </p>
                            </td>
                          </tr>
                        ) : (
                          saldosPaginados.map((s) => (
                            <tr
                              key={s.id}
                              className="hover:bg-gray-50 transition-colors"
                            >
                              <td className="px-6 py-4 font-semibold text-gray-900">
                                {s.nombres}
                              </td>
                              <td className="px-6 py-4 font-mono text-sm text-gray-600">
                                {s.cedula}
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-500">
                                {s.unidad_organica || "—"}
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold">
                                  {horasADias(s.horas_totales)}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-amber-600 font-medium">
                                {horasADias(s.horas_usadas)}
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-sm font-bold ${
                                    s.horas_disponibles <= 0
                                      ? "bg-red-100 text-red-600"
                                      : "bg-green-100 text-green-600"
                                  }`}
                                >
                                  {horasADias(s.horas_disponibles)}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-lg text-xs font-mono">
                                  <Calendar size={12} /> {s.anio}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                {s.movimientos_count > 0 ? (
                                  <button
                                    onClick={() => abrirModalHistorial(s)}
                                    className="p-2 bg-gray-100 text-gray-500 hover:bg-blue-100 hover:text-blue-600 rounded-lg transition-all hover:scale-110"
                                    title="Ver historial de movimientos"
                                  >
                                    <History size={16} />
                                  </button>
                                ) : (
                                  <span className="text-gray-300">—</span>
                                )}
                              </td>
                              <td className="px-6 py-4">
                                <button
                                  onClick={() => handleAbrirEditarSaldo(s)}
                                  className="p-2 bg-amber-50 text-amber-600 hover:bg-amber-100 rounded-lg transition-all hover:scale-110"
                                  title="Corregir saldo"
                                >
                                  <Pencil size={16} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Paginación */}
                  {totalPagesSaldos > 1 && (
                    <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-200">
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-500">
                          Mostrando{" "}
                          <b className="text-gray-900">
                            {saldosPaginados.length}
                          </b>{" "}
                          de{" "}
                          <b className="text-gray-900">
                            {saldosFiltrados.length}
                          </b>{" "}
                          saldos
                        </span>
                        <select
                          value={limitSaldos}
                          onChange={(e) =>
                            handleLimitChangeSaldos(Number(e.target.value))
                          }
                          className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm bg-white"
                        >
                          <option value={10}>10 por página</option>
                          <option value={25}>25 por página</option>
                          <option value={50}>50 por página</option>
                        </select>
                      </div>

                      <PageNumbers
                        page={pageSaldos}
                        totalPages={totalPagesSaldos}
                        onPageChange={handlePageChangeSaldos}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal crear usuario */}
      {modalUsuario && servidorSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setModalUsuario(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden animate-modal-in">
            <div className="bg-linear-to-r from-gray-900 to-gray-800 text-white px-6 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Crear Usuario</h2>
                    <p className="text-sm text-gray-300">
                      {servidorSeleccionado.nombres}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setModalUsuario(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-all"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <p className="text-sm text-gray-600 flex items-start gap-2">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  El sistema generará una credencial temporal vigente 72 horas.
                  Se mostrará una sola vez: entréguela por el canal
                  institucional confidencial. El servidor deberá cambiarla en
                  su primer acceso.
                </p>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setModalUsuario(false)}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCrearUsuario}
                  className="flex-1 px-4 py-3 bg-linear-to-r from-blue-600 to-blue-700 text-white rounded-xl font-medium hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg"
                >
                  Crear Usuario
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal asignar saldo */}
      {modalSaldo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => {
              setModalSaldo(false);
              setFiltroSelectServidor("");
            }}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden animate-modal-in">
            <div className="bg-linear-to-r from-gray-900 to-gray-800 text-white px-6 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Asignar Saldo</h2>
                    <p className="text-sm text-gray-300">Permisos anuales</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setModalSaldo(false);
                    setFiltroSelectServidor("");
                  }}
                  className="p-2 hover:bg-white/10 rounded-lg transition-all"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-6">
              <div className="space-y-5">
                <div>
                  <SelectPremium
                    label="Servidor"
                    required
                    placeholder="Escribe cédula o nombres (5+ caracteres)..."
                    options={opcionesServidores}
                    value={
                      todosServidores
                        .map((s) => ({
                          value: s.servidor_id,
                          label: `${s.nombres} — ${s.cedula}`,
                        }))
                        .find((o) => o.value === formSaldo.servidor_id) || null
                    }
                    onChange={(opt) =>
                      setFormSaldo((p) => ({
                        ...p,
                        servidor_id: opt?.value || "",
                      }))
                    }
                    onInputChange={(val) => setFiltroSelectServidor(val || "")}
                  />
                  {filtroSelectServidor.length > 0 &&
                    filtroSelectServidor.length < 5 && (
                      <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                        <AlertCircle size={12} /> Escribe al menos 5
                        caracteres de cédula o nombres para ver resultados
                      </p>
                    )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Días de permiso
                  </label>
                  <input
                    type="number"
                    value={formSaldo.dias}
                    onChange={(e) =>
                      setFormSaldo((p) => ({
                        ...p,
                        dias: parseInt(e.target.value),
                      }))
                    }
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    min={1}
                    max={30}
                  />
                  {formSaldo.dias && (
                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                      <TrendingUp size={12} /> Equivale a{" "}
                      <span className="font-semibold text-blue-600">
                        {formSaldo.dias * 8} horas
                      </span>{" "}
                      ({formSaldo.dias} días × 8 horas)
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Descripción{" "}
                    <span className="text-gray-400 text-xs">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={formSaldo.descripcion}
                    onChange={(e) =>
                      setFormSaldo((p) => ({
                        ...p,
                        descripcion: e.target.value,
                      }))
                    }
                    placeholder="Ej: Saldo inicial 2026"
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setModalSaldo(false);
                    setFiltroSelectServidor("");
                  }}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCrearSaldo}
                  className="flex-1 px-4 py-3 bg-linear-to-r from-blue-600 to-blue-700 text-white rounded-xl font-medium hover:from-blue-700 hover:to-blue-800 transition-all shadow-lg"
                >
                  Asignar Saldo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal historial de movimientos */}
      {modalHistorial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setModalHistorial(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden max-h-[85vh] flex flex-col animate-modal-in">
            <div className="bg-linear-to-r from-gray-900 to-gray-800 text-white px-6 py-5 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <History className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">
                      Historial de movimientos
                    </h2>
                    <p className="text-sm text-gray-300">
                      {modalHistorial.nombres} — {modalHistorial.cedula}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setModalHistorial(null)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-all"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-3">
              {cargandoHistorial ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                </div>
              ) : (
              historialMovimientos.map((m, i) => (
                <div
                  key={i}
                  className="border border-gray-200 rounded-xl p-4"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`px-2 py-1 rounded-lg text-xs font-semibold ${
                        TIPO_MOVIMIENTO_BADGE[m.tipo] ||
                        "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {TIPO_MOVIMIENTO_LABEL[m.tipo] || m.tipo}
                    </span>
                    <span className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                      {horasADias(m.horas)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">
                    {m.descripcion || "—"}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(m.created_at).toLocaleDateString("es-EC", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              ))
              )}
            </div>
          </div>
        </div>
      )}

      {modalEditarSaldo && saldoEditando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
            onClick={() => {
              if (savingEditarSaldo) return;
              setModalEditarSaldo(false);
              setSaldoEditando(null);
            }}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden animate-modal-in">
            <div className="bg-linear-to-r from-gray-900 to-gray-800 text-white px-6 py-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/10 rounded-lg">
                    <Pencil className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Corregir Saldo</h2>
                    <p className="text-sm text-gray-300">
                      {saldoEditando.nombres}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (savingEditarSaldo) return;
                    setModalEditarSaldo(false);
                    setSaldoEditando(null);
                  }}
                  className="p-2 hover:bg-white/10 rounded-lg transition-all"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-6">
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-700">
                  Esto reemplaza directamente el total y las horas usadas.
                  A diferencia de "Asignar saldo" (que suma), aquí se
                  corrige el valor exacto.
                </p>
              </div>
              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Total (días)
                    <span className="font-normal text-gray-400">
                      {" "}
                      — tope: {saldoEditando.tope_dias ?? 60} días
                    </span>
                  </label>
                  <input
                    type="number"
                    value={formEditarSaldo.diasTotales}
                    disabled={savingEditarSaldo}
                    onChange={(e) =>
                      setFormEditarSaldo((p) => ({
                        ...p,
                        diasTotales: e.target.value,
                      }))
                    }
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                    min={0}
                    max={saldoEditando.tope_dias ?? 60}
                    step={0.5}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Usadas (días)
                  </label>
                  <input
                    type="number"
                    value={formEditarSaldo.diasUsadas}
                    disabled={savingEditarSaldo}
                    onChange={(e) =>
                      setFormEditarSaldo((p) => ({
                        ...p,
                        diasUsadas: e.target.value,
                      }))
                    }
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                    min={0}
                    max={saldoEditando.tope_dias ?? 60}
                    step={0.5}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Motivo de la corrección{" "}
                    <span className="text-gray-400 text-xs">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={formEditarSaldo.descripcion}
                    disabled={savingEditarSaldo}
                    onChange={(e) =>
                      setFormEditarSaldo((p) => ({
                        ...p,
                        descripcion: e.target.value,
                      }))
                    }
                    placeholder="Ej: Se asignaron días de más por error"
                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setModalEditarSaldo(false);
                    setSaldoEditando(null);
                  }}
                  disabled={savingEditarSaldo}
                  className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-all disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleGuardarEditarSaldo}
                  disabled={savingEditarSaldo}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-linear-to-r from-amber-500 to-amber-600 text-white rounded-xl font-medium hover:from-amber-600 hover:to-amber-700 transition-all shadow-lg disabled:opacity-60"
                >
                  {savingEditarSaldo ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    "Guardar corrección"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ServidorManualModal
        mode="editar"
        open={modalEditarServidor}
        servidorId={servidorIdEditar}
        onClose={() => {
          setModalEditarServidor(false);
          setServidorIdEditar(null);
        }}
        onSuccess={() => {
          setModalEditarServidor(false);
          setServidorIdEditar(null);
          cargarServidores({ page, limit, search, filtro: filtroUsuario });
        }}
      />

      <ServidorManualModal
        mode="crear"
        open={modalCrearServidor}
        continuarAccion={false}
        onClose={() => setModalCrearServidor(false)}
        onSuccess={() => {
          setModalCrearServidor(false);
          cargarDatos();
        }}
      />
    </div>
  );
}
