import { Skeleton } from '../../components/ui/Loading';

export default function NotificationsSkeleton() {
  return (
    <div className="space-y-2 sm:space-y-3" role="status" aria-label="Cargando notificaciones">
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="space-y-2.5 rounded-lg border border-line bg-surface p-3 sm:space-y-3 sm:p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-md sm:h-9 sm:w-9" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton tone="muted" className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton tone="muted" className="h-3 w-full" />
        </div>
      ))}
    </div>
  );
}
