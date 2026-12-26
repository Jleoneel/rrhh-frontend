import { Cpu, Terminal } from "lucide-react";
import BiometricosHeader from "../components/BiometricosHeader";
import DispositivosTab from "../components/DispositivosTab";
import ComandosTab from "../components/ComandosTab";

export default function Dispositivos() {
  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <BiometricosHeader icon={Cpu} titulo="Dispositivos" subtitulo="Equipos biométricos conectados a HPVCB" />
        <DispositivosTab />

        <div className="mt-10 mb-4 flex items-center gap-2">
          <Terminal className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-semibold text-gray-800">Comandos enviados a los equipos</h2>
        </div>
        <ComandosTab />
      </div>
    </div>
  );
}
