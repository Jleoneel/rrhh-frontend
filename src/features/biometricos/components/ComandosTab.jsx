import { useEffect, useState, useCallback } from "react";
import { Loader2, Terminal, Clock, Send, CheckCircle2, XCircle } from "lucide-react";
import { getComandos } from "../hooks/biometricos.service";

const ESTADO_ESTILO = {
  PENDIENTE: { icon: Clock, clase: "bg-gray-100 text-gray-600 border-gray-200" },
  ENVIADO: { icon: Send, clase: "bg-blue-50 text-blue-700 border-blue-200" },
  CONFIRMADO: { icon: CheckCircle2, clase: "bg-green-50 text-green-700 border-green-200" },
  ERROR: { icon: XCircle, clase: "bg-red-50 text-red-700 border-red-200" },
};

const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString("es-ES", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";

// Comandos encolados hacia los equipos (hoy, solo borrado de usuario al
// dar de baja un servidor — ver encolarBorradoServidor en el backend).
// PENDIENTE: esperando que el equipo haga polling (hasta ~10-15 s).
// ENVIADO: ya se le entregó, esperando que confirme.
// CONFIRMADO/ERROR: respondió con el resultado (Return=0 u otro).
// El comando (DATA DELETE USERINFO) sigue la documentación pública del
// protocolo PUSH/ADMS de ZKTeco — todavía sin confirmar contra el
// firmware real del equipo de pruebas.
export default function ComandosTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const cargar = useCallback(async () => {
    try {
      setRows(await getComandos());
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
    const t = setInterval(cargar, 10000);
    return () => clearInterval(t);
  }, [cargar]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-10 w-10 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-16 text-center text-gray-500">
        <Terminal className="mx-auto mb-3 text-gray-400" size={40} />
        No se ha encolado ningún comando todavía.
        <p className="text-sm text-gray-400 mt-2">
          Se encola uno automáticamente al dar de baja un servidor que tenga un PIN mapeado.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-linear-to-r from-gray-100 to-gray-50 border-b border-gray-200">
              {["Equipo", "PIN", "Comando", "Motivo", "Estado", "Creado", "Enviado", "Confirmado"].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((c) => {
              const { icon: Icon, clase } = ESTADO_ESTILO[c.estado] || ESTADO_ESTILO.PENDIENTE;
              return (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-800">{c.dispositivo}</td>
                  <td className="px-4 py-3 font-mono text-gray-700">{c.pin}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{c.comando}</td>
                  <td className="px-4 py-3 text-gray-600">{c.motivo || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${clase}`}>
                      <Icon size={12} />
                      {c.estado}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{fechaHora(c.creado_en)}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{fechaHora(c.enviado_en)}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{fechaHora(c.confirmado_en)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
