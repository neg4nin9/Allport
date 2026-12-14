const SKELETON_CARDS = Array.from({ length: 6 }, (_, index) => index);

export default function PatientsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      role="status"
      aria-label="Cargando pacientes"
    >
      {SKELETON_CARDS.map((i) => (
        <div
          key={i}
          className="animate-pulse space-y-4 rounded-lg border border-line bg-surface p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-md bg-surface-hover" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-surface-hover" />
              <div className="h-3 w-1/2 rounded bg-surface-muted" />
            </div>
          </div>
          <div className="space-y-2 border-t border-line-soft pt-3">
            <div className="h-3 w-full rounded bg-surface-muted" />
            <div className="h-3 w-2/3 rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
