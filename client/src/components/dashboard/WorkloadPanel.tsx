import { useEffect, useState } from 'react';
import { WarningCircleIcon as WarningCircle, UsersIcon as Users, CalendarDotsIcon as CalendarDots, WarningIcon as Warning } from '@phosphor-icons/react';
import { dashboardService, type TherapistWorkload } from '../../services/dashboard.service';
import { LoadingStatus } from '../ui/Loading';

export default function WorkloadPanel() {
  const [workload, setWorkload] = useState<TherapistWorkload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    dashboardService.getWorkload()
      .then(({ workload: data }) => { if (!cancelled) setWorkload(data); })
      .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Error al cargar carga de trabajo'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <LoadingStatus label="Cargando carga de trabajo…" className="fade-enter py-8" />
    );
  }

  if (error) {
    return (
      <div className="error-enter flex items-center gap-2 rounded-lg border border-danger-border bg-danger-tint p-4 text-sm text-danger-text">
        <WarningCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (workload.length === 0) {
    return (
      <p className="fade-enter py-6 text-center text-sm text-ink-ghost">No hay terapeutas activos.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs font-medium text-ink-muted">
            <th className="pb-3 pr-4">Terapeuta</th>
            <th className="pb-3 pr-4 text-right">
              <span className="flex items-center justify-end gap-1" title="Pacientes activos asignados">
                <Users className="h-3.5 w-3.5" />Pacientes activos
              </span>
            </th>
            <th className="pb-3 pr-4 text-right">
              <span className="flex items-center justify-end gap-1" title="Sesiones registradas en el mes actual">
                <CalendarDots className="h-3.5 w-3.5" />Sesiones este mes
              </span>
            </th>
            <th className="pb-3 text-right">
              <span className="flex items-center justify-end gap-1" title="Pacientes cuya última sesión excedió la frecuencia configurada">
                <Warning className="h-3.5 w-3.5" />Con seguimiento vencido
              </span>
            </th>
          </tr>
        </thead>
        <tbody className="stagger-list divide-y divide-line-soft">
          {workload.map((row) => (
            <tr key={row.therapist_id} className="hover:bg-surface-raised transition-colors">
              <td className="py-3 pr-4 font-medium text-ink">{row.therapist_name}</td>
              <td className="py-3 pr-4 text-right font-mono tabular-nums text-ink">{row.active_patients}</td>
              <td className="py-3 pr-4 text-right font-mono tabular-nums text-ink">{row.sessions_this_month}</td>
              <td className="py-3 text-right">
                {row.overdue_patients > 0 ? (
                  <span className="error-enter inline-flex items-center gap-1 rounded-md border border-warning-border bg-warning-tint px-2 py-0.5 text-xs font-medium text-warning-text">
                    <Warning className="h-3 w-3" />
                    {row.overdue_patients}
                  </span>
                ) : (
                  <span className="font-mono tabular-nums text-ink-ghost">0</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
