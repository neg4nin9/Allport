import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { ApiError } from '../../services/api';
import { patientService } from '../../services/patient.service';
import type {
  PatientAuditAction,
  PatientAuditEntry,
  PatientAuditFilterAction,
} from '../../types/patient';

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
  { label: string; classes: string; dot: string }
> = {
  created: {
    label: 'Creado',
    classes: 'border-success-border bg-success-tint text-brand-deep-text',
    dot: 'bg-emerald-500',
  },
  updated: {
    label: 'Actualizado',
    classes: 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-[#343A5C] dark:bg-[#1D2133] dark:text-[#B3BAE8]',
    dot: 'bg-indigo-500',
  },
  archived: {
    label: 'Archivado',
    classes: 'border-warning-border bg-warning-tint text-warning-text',
    dot: 'bg-amber-500',
  },
  restored: {
    label: 'Restaurado',
    classes: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-[#2F5040] dark:bg-[#1B2A21] dark:text-[#A6D8BC]',
    dot: 'bg-emerald-500',
  },
  transfer: {
    label: 'Transferido',
    classes: 'border-sky-300 bg-sky-50 text-sky-800 dark:border-[#30445C] dark:bg-[#1B2633] dark:text-[#AAC7E4]',
    dot: 'bg-sky-500',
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
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold tracking-[0.03em] ${badge.classes}`}
    >
      <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${badge.dot}`} aria-hidden="true" />
      {badge.label}
    </span>
  );
}

function formatDateTime(iso: string): { date: string; time: string } {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: iso, time: '' };
  }
  return {
    date: parsed.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    time: parsed.toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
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
      ? 'bg-surface-raised text-ink-muted line-through decoration-ink-faint/60'
      : 'bg-success-tint/60 text-ink';

  return (
    <span
      title={value}
      className={`inline-block max-w-[220px] break-words rounded px-1.5 py-0.5 text-xs leading-relaxed ${toneClass}`}
    >
      {value}
    </span>
  );
}

interface PatientAuditLogProps {
  patientId: number;
  reloadKey?: number;
}

export function PatientAuditLog({ patientId, reloadKey = 0 }: PatientAuditLogProps) {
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
  }, [patientId, page, actionFilter, reloadTick, reloadKey]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const rangeStart = total === 0 ? 0 : offset + 1;
  const rangeEnd = Math.min(offset + entries.length, total);
  const hasPrev = page > 1;
  const hasNext = page < totalPages && offset + entries.length < total;

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 border-b border-line-soft pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
            Auditoría del expediente
          </p>
          <h3 className="text-base font-semibold leading-snug text-ink">
            Historial de Cambios
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Registro cronológico de creación, modificaciones de datos, archivado, restauración y transferencias del paciente.
          </p>
        </div>

        {/* Filtros por acción */}
        <div
          role="group"
          aria-label="Filtrar historial por tipo de acción"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface p-1"
        >
          {ACTION_FILTERS.map(({ value, label }) => {
            const active = actionFilter === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => handleFilterChange(value)}
                aria-pressed={active}
                className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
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

      {/* Estado de carga */}
      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-line bg-surface p-8"
        >
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-brand-border" />
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-ghost">
            Cargando historial de cambios...
          </p>
        </div>
      )}

      {/* Estado de error (incluyendo 403) */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-lg border border-danger-border bg-surface p-8 text-center"
        >
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-danger-border bg-danger-tint">
            {error.status === 403 ? (
              <Lock className="h-5 w-5 text-danger-text" strokeWidth={1.75} />
            ) : (
              <AlertCircle className="h-5 w-5 text-danger-text" strokeWidth={1.75} />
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
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              Reintentar
            </button>
          )}
        </div>
      )}

      {/* Estado vacío */}
      {!loading && !error && entries.length === 0 && (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-md border border-line bg-surface-raised">
            <History className="h-5 w-5 text-ink-faint" strokeWidth={1.75} />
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

      {/* Tabla de auditoría */}
      {!loading && !error && entries.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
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
                  const { date, time } = formatDateTime(entry.created_at);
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

          {/* Paginación */}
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
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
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
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PatientAuditLog;
