import { Skeleton } from '../ui/Loading';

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
          className="space-y-4 rounded-lg border border-line bg-surface p-5"
          aria-hidden="true"
        >
          <div className="flex items-start gap-3">
            <Skeleton className="h-11 w-11 rounded-md" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton tone="muted" className="h-3 w-1/2" />
            </div>
            <Skeleton tone="muted" className="h-6 w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}
