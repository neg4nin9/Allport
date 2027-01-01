import { CalendarCheckIcon as CalendarCheck } from '@phosphor-icons/react';
import type { Overview } from './reportUtils';

interface Props {
  workload: Overview['workload'];
}

export function WorkloadSection({ workload }: Props) {
  const workloadKey = workload.map((row) => `${row.therapist_id}-${row.completed_appointments}-${row.soap_sessions}-${row.active_patients}`).join('|');

  return (
    <section aria-labelledby="workload-title" className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="flex items-start gap-3 border-b border-line p-3 sm:p-5">
                <div className="mt-0.5 shrink-0 rounded-full border border-line bg-surface-raised p-1.5 text-brand-text sm:p-2"><CalendarCheck className="h-4 w-4" /></div>
                <div>
                  <h2 id="workload-title" className="font-semibold text-ink">Carga del equipo</h2>
                  <p className="mt-1 text-xs text-ink-muted">Citas y sesiones realizadas en el periodo; pacientes activos actuales.</p>
                </div>
              </div>
              <div key={`mobile-${workloadKey}`} className="stagger-list divide-y divide-line sm:hidden">
                {workload.map((row) => <article key={row.therapist_id} className="px-3 py-2.5 transition-colors hover:bg-surface-raised">
                  <h3 className="text-sm font-medium text-ink">{row.therapist_name}</h3>
                  <dl className="mt-1 grid grid-cols-3 gap-2 text-xs text-ink-muted">
                    <div><dt>Citas completadas</dt><dd className="font-semibold tabular-nums text-ink">{row.completed_appointments}</dd></div>
                    <div><dt>Sesiones</dt><dd className="font-semibold tabular-nums text-ink">{row.soap_sessions}</dd></div>
                    <div><dt>Pacientes activos</dt><dd className="font-semibold tabular-nums text-ink">{row.active_patients}</dd></div>
                  </dl>
                </article>)}
              </div>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <thead className="bg-surface-raised text-xs font-medium text-ink-muted"><tr>
                    <th scope="col" className="px-5 py-3">Terapeuta</th>
                    <th scope="col" className="px-5 py-3 text-right">Citas completadas</th>
                    <th scope="col" className="px-5 py-3 text-right">Sesiones registradas</th>
                    <th scope="col" className="px-5 py-3 text-right">Pacientes activos</th>
                  </tr></thead>
                  <tbody key={workloadKey} className="stagger-list">{workload.map((row) => <tr key={row.therapist_id} className="border-t border-line transition-colors hover:bg-surface-raised">
                    <th scope="row" className="px-5 py-3 font-medium text-ink">{row.therapist_name}</th>
                    <td className="px-5 py-3 text-right tabular-nums text-ink">{row.completed_appointments}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-ink">{row.soap_sessions}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-ink">{row.active_patients}</td>
                  </tr>)}</tbody>
                </table>
              </div>
            </section>
  );
}
