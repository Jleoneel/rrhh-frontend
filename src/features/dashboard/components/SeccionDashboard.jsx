// Tarjeta de sección del Dashboard: mismo encabezado (ícono + título +
// subtítulo, acción opcional a la derecha) para que Acciones de Personal y
// Biométricos se lean como un mismo sistema.
export default function SeccionDashboard({
  // eslint-disable-next-line no-unused-vars
  icon: Icon,
  titulo,
  subtitulo,
  accion,
  children,
}) {
  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-institucional/5 text-institucional rounded-lg">
            <Icon size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
            {subtitulo && <p className="text-sm text-slate-500">{subtitulo}</p>}
          </div>
        </div>
        {accion}
      </div>
      {children}
    </section>
  );
}
