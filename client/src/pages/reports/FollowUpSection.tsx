import { Link } from 'react-router-dom';
import { UsersThreeIcon as UsersThree } from '@phosphor-icons/react';
import DynamicCollapsible from '../../components/ui/DynamicCollapsible';
import { usePresence } from '../../hooks/usePresence';
import { formatDate, statusForPatient } from './reportUtils';
import type { AdherencePatient } from './reportUtils';

type FollowUp = { patient: AdherencePatient; status: ReturnType<typeof statusForPatient> };

interface Props {
  followUps: FollowUp[];
  visibleFollowUps: FollowUp[];
  overduePatients: number;
  showAllPatients: boolean;
  setShowAllPatients: (value: (previous: boolean) => boolean) => void;
}

export function FollowUpSection({ followUps, visibleFollowUps, overduePatients, showAllPatients, setShowAllPatients }: Props) {
  const { mounted: expandedRowsMounted, exiting: expandedRowsExiting } = usePresence(showAllPatients, 260);

  return (
    <section aria-labelledby="follow-up-title" className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3 sm:p-5">
        <div className="flex items-start gap-2 sm:gap-3">
          <div className="mt-0.5 shrink-0 rounded-full border border-line bg-surface-raised p-1.5 text-brand-text sm:p-2"><UsersThree className="h-4 w-4" /></div>
          <div>
            <h2 id="follow-up-title" className="font-semibold text-ink">Continuidad de atención</h2>
          </div>
        </div>
        {followUps.length > 0 && <div className="flex flex-wrap gap-x-3 text-xs text-ink-muted sm:block sm:text-right">
          <p><span className="font-semibold tabular-nums text-ink">{followUps.length}</span> sin cita próxima</p>
          <p className={overduePatients ? 'text-danger-text' : ''}>{overduePatients} con frecuencia superada</p>
        </div>}
      </div>
      {followUps.length === 0 ? <div className="flex items-center gap-3 p-3 sm:p-5">
        <div className="shrink-0 rounded-full border border-line bg-surface-raised p-2 text-ink-muted"><UsersThree className="h-4 w-4" /></div>
        <div>
        <p className="text-sm font-medium text-ink">Sin revisiones de agenda pendientes</p>
        <p className="mt-1 text-sm text-ink-muted">Todos los pacientes activos tienen una cita futura registrada.</p>
        </div>
      </div> : <>
        <div className="hidden grid-cols-[minmax(12rem,1fr)_9rem_10rem_minmax(10rem,auto)] gap-3 bg-surface-raised px-5 py-2 text-xs font-medium text-ink-muted xl:grid">
          <span>Paciente</span><span>Última sesión</span><span>Frecuencia</span><span>Agenda</span>
        </div>
        <div className="divide-y divide-line">
          {visibleFollowUps.slice(0, 8).map(({ patient, status }) => <article key={patient.id} className="grid grid-cols-2 items-center gap-x-2 gap-y-1.5 px-3 py-2.5 transition-colors hover:bg-surface-raised focus-within:bg-surface-raised sm:px-5 xl:grid-cols-[minmax(12rem,1fr)_9rem_10rem_minmax(10rem,auto)] xl:items-center">
            <div className="min-w-0">
              <Link className="truncate text-sm font-medium text-brand-text hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40" to={`/pacientes/${patient.id}`}>
                {patient.first_name} {patient.last_name}
              </Link>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted xl:hidden">Última sesión</p>
              <p className="mt-0.5 text-sm text-ink">{formatDate(patient.last_session)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-ink-muted xl:hidden">Frecuencia</p>
              <p className="mt-0.5 text-sm text-ink">{patient.session_frequency_weeks ? `Cada ${patient.session_frequency_weeks} semanas` : 'Sin definir'}</p>
            </div>
            <span className={`col-start-2 row-start-1 inline-flex w-fit justify-self-end items-center rounded-full border px-2 py-0.5 text-xs font-medium xl:col-auto xl:row-auto ${status.style}`}>{status.label}</span>
          </article>)}
          <DynamicCollapsible open={showAllPatients}>
            <div
              aria-hidden={!showAllPatients || expandedRowsExiting}
              className={`stagger-list divide-y divide-line transition-opacity duration-200 motion-reduce:transition-none ${
                expandedRowsExiting ? 'opacity-0' : ''
              }`}
            >
              {expandedRowsMounted && followUps.slice(8).map(({ patient, status }) => (
                <article key={patient.id} className="grid grid-cols-2 items-center gap-x-2 gap-y-1.5 px-3 py-2.5 transition-colors hover:bg-surface-raised focus-within:bg-surface-raised sm:px-5 xl:grid-cols-[minmax(12rem,1fr)_9rem_10rem_minmax(10rem,auto)] xl:items-center">
                  <div className="min-w-0">
                    <Link tabIndex={!showAllPatients || expandedRowsExiting ? -1 : undefined} className="truncate text-sm font-medium text-brand-text hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40" to={`/pacientes/${patient.id}`}>
                      {patient.first_name} {patient.last_name}
                    </Link>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink-muted xl:hidden">Última sesión</p>
                    <p className="mt-0.5 text-sm text-ink">{formatDate(patient.last_session)}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink-muted xl:hidden">Frecuencia</p>
                    <p className="mt-0.5 text-sm text-ink">{patient.session_frequency_weeks ? `Cada ${patient.session_frequency_weeks} semanas` : 'Sin definir'}</p>
                  </div>
                  <span className={`col-start-2 row-start-1 inline-flex w-fit justify-self-end items-center rounded-full border px-2 py-0.5 text-xs font-medium xl:col-auto xl:row-auto ${status.style}`}>{status.label}</span>
                </article>
              ))}
            </div>
          </DynamicCollapsible>
        </div>
        {followUps.length > 8 && <div className="border-t border-line px-3 py-2 sm:px-5">
          <button type="button" onClick={() => setShowAllPatients((value) => !value)} className="text-sm font-medium text-brand-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            {showAllPatients ? 'Mostrar menos' : `Ver los ${followUps.length} pacientes`}
          </button>
        </div>}
        <p className="border-t border-line bg-surface-raised/50 px-3 py-2 text-xs leading-relaxed text-ink-muted sm:px-5">
          Pacientes activos sin cita futura registrada.
        </p>
      </>}
    </section>
  );
}
