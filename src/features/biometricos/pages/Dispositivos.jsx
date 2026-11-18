import { Cpu } from "lucide-react";
import BiometricosHeader from "../components/BiometricosHeader";
import DispositivosTab from "../components/DispositivosTab";

export default function Dispositivos() {
  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <BiometricosHeader icon={Cpu} titulo="Dispositivos" subtitulo="Equipos biométricos conectados a HPVCB" />
        <DispositivosTab />
      </div>
    </div>
  );
}
