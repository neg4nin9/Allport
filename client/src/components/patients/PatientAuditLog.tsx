import { useCallback, useEffect, useState } from 'react';
import { WarningCircleIcon as WarningCircle, CaretLeftIcon as CaretLeft, CaretRightIcon as CaretRight, ClockCounterClockwiseIcon as ClockCounterClockwise, LockIcon as Lock, ArrowsClockwiseIcon as ArrowsClockwise } from '@phosphor-icons/react';
import { ApiError } from '../../services/api';
import { patientService } from '../../services/patient.service';
import { LoadingStatus } from '../ui/Loading';
import type {
  PatientAuditAction,
  PatientAuditEntry,
  PatientAuditFilterAction,
} from '../../types/patient';
import { formatDateTime } from '../../utils/dateFormat';

const PAGE_LIMIT = 20;

const ACTION_FILTERS: { value: PatientAuditFilterAction; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'created', label: 'Creado' },
  { value: 'updated', label: 'Actualizado' },
  { value: 'archived', label: 'Archivado' },
  { value: 'restored', label: 'Restaurado' },
  { value: 'transfer', label: 'Transferido' },
];

const ACTION_BADGE_MAP: Record<
  PatientAuditAction,
  { label: string; classes: string; accent: string }
> = {
  created: {
    label: 'Creado',
    classes: 'border-success-border bg-success-tint text-success-text',
    accent: 'border-l-success-border',
  },
  updated: {
    label: 'Actualizado',
    classes: 'border-info-border bg-info-tint text-info-text',
    accent: 'border-l-info-border',
  },
  archived: {
    label: 'Archivado',
    classes: 'border-warning-border bg-warning-tint text-warning-text',
    accent: 'border-l-warning-border',
  },
  restored: {
    label: 'Restaurado',
    classes: 'border-success-border bg-success-tint text-success-text',
    accent: 'border-l-success-border',
  },
  transfer: {
    label: 'Transferido',
    classes: 'border-info-border bg-info-tint text-info-text',
    accent: 'border-l-info-border',
  },
};

const FIELD_LABELS: Record<string, string> = {
  first_name: 'Nombre',
  last_name: 'Apellidos',
  dob: 'Fecha de nacimiento',
  phone: 'Teléfono',
  email: 'Correo electrónico',
  emergency_contact_name: 'Contacto de emergencia',
  emergency_contact_phone: 'Teléfono de emergencia',
  medical_history: 'Antecedentes clínicos',
  therapist_id: 'Terapeuta responsable',
  status: 'Estado',
  handover_notes: 'Notas de traspaso',
};

function ActionBadge({ action }: { action: string }) {
  const badge = ACTION_BADGE_MAP[action as PatientAuditAction];
  if (!badge) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-line bg-surface-muted px-2 py-0.5 text-[11px] font-semibold tracking-[0.03em] text-ink-soft">
        {action}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border border-l-[3px] px-2 py-0.5 text-[11px] font-semibold tracking-[0.03em] ${badge.accent} ${badge.classes}`}
    >
      {badge.label}
    </span>
  );
}

function formatFieldLabel(field: string | null): string {
  if (!field) return '—';
  return FIELD_LABELS[field] ?? field;
}

function ValueCell({ value, tone }: { value: string | null; tone: 'old' | 'new' }) {
  if (value === null || value === '') {
    return <span className="italic text-ink-faint">—</span>;
  }

  const toneClass =
    tone === 'old'
      ? 'bg-surface-raised text-ink-muted'
      : 'bg-success-tint/60 text-ink';

  return (
    <span
      title={value}
      className={`inline-block max-w-full break-words rounded px-1.5 py-0.5 text-xs leading-relaxed sm:max-w-[280px] ${toneClass}`}
    >
      {value}
    </span>
  );
}

interface PatientAuditLogProps {
  patientId: number;
}

export function PatientAuditLog({ patientId }: PatientAuditLogProps) {
  const [entries, setEntries] = useState<PatientAuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState<PatientAuditFilterAction>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const handleFilterChange = (nextAction: PatientAuditFilterAction) => {
    setActionFilter(nextAction);
    setPage(1);
  };

  const handleRetry = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!patientId || Number.isNaN(patientId)) return;
    let cancelled = false;

    setLoading(true);
    setError(null);

    patientService
      .getAuditLog(patientId, {
        page,
        limit: PAGE_LIMIT,
        action: actionFilter,
      })
      .then((res) => {
        if (cancelled) return;
        setEntries(Array.isArray(res.data) ? res.data : []);
        setTotal(typeof res.total === 'number' ? res.total : 0);
        setOffset(typeof res.offset === 'number' ? res.offset : (page - 1) * PAGE_LIMIT);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 403) {
            setError({
              status: 403,
              message: 'No tienes permisos para consultar el historial de cambios de este paciente.',
            });
          } else {
            setError({
              status: err.status,
              message: err.message || 'No se pudo cargar el historial de cambios.',
            });
          }
          return;
        }
        const fallbackMsg =
          err instanceof Error ? err.message : 'No se pudo cargar el historial de cambios.';
        setError({ message: fallbackMsg });
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [patientId, page, actionFilter, reloadTick]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const rangeStart = total === 0 ? 0 : offset + 1;
  const rangeEnd = Math.min(offset + entries.length, total);
  const hasPrev = page > 1;
  const hasNext = page < totalPages && offset + entries.length < total;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-line-soft pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-base font-semibold leading-snug text-ink">
            Historial de cambios
          </h3>
        </div>

        <div
          role="group"
          aria-label="Filtrar historial por tipo de acción"
          className="flex min-w-0 flex-wrap items-center gap-1 rounded-lg border border-line bg-surface p-1"
        >
          {ACTION_FILTERS.map(({ value, label }) => {
            const active = actionFilter === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => handleFilterChange(value)}
                aria-pressed={active}
                className={`whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:px-3 ${
                  active
                    ? 'border-success-border bg-success-tint text-brand-deep-text'
                    : 'border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <LoadingStatus
          label="Cargando historial de cambios..."
          spinnerSize="lg"
          className="min-h-[240px] flex-col gap-3 rounded-lg border border-line bg-surface p-8"
        />
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-lg border border-danger-border bg-surface p-8 text-center"
        >
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-danger-border bg-danger-tint">
            {error.status === 403 ? (
              <Lock className="h-5 w-5 text-danger-text" weight="regular" />
            ) : (
              <WarningCircle className="h-5 w-5 text-danger-text" weight="regular" />
            )}
          </div>
          <h4 className="font-serif text-lg text-ink">
            {error.status === 403 ? 'Acceso restringido' : 'Error al cargar el historial'}
          </h4>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
            {error.message}
          </p>
          {error.status !== 403 && (
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3.5 py-2 text-xs font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              <ArrowsClockwise className="h-3.5 w-3.5" weight="regular" />
              Reintentar
            </button>
          )}
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-line bg-surface-raised">
            <ClockCounterClockwise className="h-5 w-5 text-ink-faint" weight="regular" />
          </div>
          <h4 className="text-sm font-semibold text-ink">
            Sin registros de cambios
          </h4>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
            {actionFilter === 'all'
              ? 'Aún no hay eventos de auditoría registrados para este paciente.'
              : 'No se encontraron eventos para el filtro de acción seleccionado.'}
          </p>
          {actionFilter !== 'all' && (
            <button
              type="button"
              onClick={() => handleFilterChange('all')}
              className="mt-4 inline-flex items-center rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-success-tint hover:text-brand-deep-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              Ver todas las acciones
            </button>
          )}
        </div>
      )}

      {!loading && !error && entries.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="divide-y divide-line-soft xl:hidden">
            {entries.map((entry) => (
              <article key={entry.id} className="space-y-2.5 px-3 py-3 sm:px-4">
                <div className="flex items-center justify-between gap-2">
                  <time dateTime={entry.created_at} className="min-w-0 text-xs tabular-nums text-ink-muted">
                    {formatDateTime(entry.created_at) || entry.created_at}
                  </time>
                  <div className="shrink-0"><ActionBadge action={entry.action} /></div>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="break-words font-medium text-ink">{entry.user_name || entry.user_email || 'Sistema'}</span>
                  {entry.field && (
                    <>
                      <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-ink-faint" />
                      <span className="break-words text-ink-muted">{formatFieldLabel(entry.field)}</span>
                    </>
                  )}
                </div>
                {(entry.old_value || entry.new_value) && (
                  <dl className="grid gap-1">
                    <div className="flex items-baseline gap-2">
                      <dt className="w-14 shrink-0 text-[11px] text-ink-muted">Anterior</dt>
                      <dd className="min-w-0 flex-1"><ValueCell value={entry.old_value} tone="old" /></dd>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <dt className="w-14 shrink-0 text-[11px] text-ink-muted">Nuevo</dt>
                      <dd className="min-w-0 flex-1"><ValueCell value={entry.new_value} tone="new" /></dd>
                    </div>
                  </dl>
                )}
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto xl:block">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-surface-raised font-mono text-[10px] uppercase tracking-[0.14em] text-ink-ghost">
                  <th scope="col" className="px-4 py-3 font-medium">Fecha y hora</th>
                  <th scope="col" className="px-4 py-3 font-medium">Usuario</th>
                  <th scope="col" className="px-4 py-3 font-medium">Acción</th>
                  <th scope="col" className="px-4 py-3 font-medium">Campo</th>
                  <th scope="col" className="px-4 py-3 font-medium">Valor anterior</th>
                  <th scope="col" className="px-4 py-3 font-medium">Valor nuevo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {entries.map((entry) => {
                  const formattedDateTime = formatDateTime(entry.created_at, {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  }) || entry.created_at;
                  const [date, time = ''] = formattedDateTime.split(' · ');
                  const displayUser = entry.user_name || entry.user_email || 'Sistema';

                  return (
                    <tr
                      key={entry.id}
                      className="align-top transition-colors hover:bg-surface-raised/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="font-mono tabular-nums text-ink-soft">{date}</div>
                        {time && (
                          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-faint">
                            {time}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{displayUser}</div>
                        {entry.user_name && entry.user_email && (
                          <div className="mt-0.5 text-[11px] text-ink-faint">
                            {entry.user_email}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <ActionBadge action={entry.action} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-ink-soft">
                        {formatFieldLabel(entry.field)}
                      </td>
                      <td className="px-4 py-3">
                        <ValueCell value={entry.old_value} tone="old" />
                      </td>
                      <td className="px-4 py-3">
                        <ValueCell value={entry.new_value} tone="new" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3 sm:flex-row">
            <p className="font-mono text-[11px] tabular-nums text-ink-ghost">
              Mostrando {rangeStart}–{rangeEnd} de {total} {total === 1 ? 'registro' : 'registros'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!hasPrev}
                className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <CaretLeft className="h-3.5 w-3.5" weight="regular" />
                Anterior
              </button>
              <span className="px-2 font-mono text-[11px] tabular-nums text-ink-muted">
                Página {page} de {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={!hasNext}
                className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-brand-border/40 hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Siguiente
                <CaretRight className="h-3.5 w-3.5" weight="regular" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PatientAuditLog;
