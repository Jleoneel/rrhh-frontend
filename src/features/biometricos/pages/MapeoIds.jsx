import { Link2 } from "lucide-react";
import BiometricosHeader from "../components/BiometricosHeader";
import MapeoTab from "../components/MapeoTab";

export default function MapeoIds() {
  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-blue-50 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <BiometricosHeader icon={Link2} titulo="Mapeo de IDs" subtitulo="ID interno de cada biométrico → servidor de HPVCB" />
        <MapeoTab />
      </div>
    </div>
  );
}
