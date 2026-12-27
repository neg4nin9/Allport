import { useNavigate } from 'react-router-dom';
import { PencilSimpleIcon as PencilSimple, TrashIcon as Trash, ArchiveIcon as Archive, ArrowCounterClockwiseIcon as ArrowCounterClockwise, WarningIcon as Warning, PhoneIcon as Phone } from '@phosphor-icons/react';
import type { Patient } from '../../types/patient';
import { LoadingSpinner } from '../ui/Loading';

interface Props {
  patient: Patient;
  variant?: 'active' | 'archived';
  onEdit?: (patient: Patient) => void;
  onArchive?: (patient: Patient) => void;
  onRestore?: (patient: Patient) => void;
  onPurge?: (patient: Patient) => void;
  restoring?: boolean;
}

export default function PatientCard({
  patient,
  variant = 'active',
  onEdit,
  onArchive,
  onRestore,
  onPurge,
  restoring = false,
}: Props) {
  const navigate = useNavigate();
  const initials = `${patient.first_name[0] || ''}${patient.last_name[0] || ''}`.toUpperCase();
  const archived = variant === 'archived' || patient.status === 'archived';
  const profilePath = `/pacientes/${patient.id}`;

  const openProfile = () => navigate(profilePath);

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={openProfile}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openProfile();
        }
      }}
      aria-label={`Ver expediente de ${patient.first_name} ${patient.last_name}`}
      className="group relative flex cursor-pointer flex-col rounded-lg border border-line bg-surface px-3 py-2.5 transition-colors hover:border-brand-border/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-line bg-surface-muted text-xs font-semibold tracking-wide text-brand-text">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="line-clamp-1 text-sm font-semibold text-ink transition-colors group-hover:text-brand-deep-text">
                {patient.first_name} {patient.last_name}
              </span>
              {archived && (
                <span className="inline-flex items-center gap-1 rounded border border-warning-border bg-warning-tint px-1.5 py-0.5 text-xs text-warning-text">
                  <Archive className="h-3 w-3" weight="bold" />
                  Archivado
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              {patient.phone ? (
                <a
                  href={`tel:${patient.phone}`}
                  onClick={(event) => event.stopPropagation()}
                  className="inline-flex items-center gap-1 tabular-nums text-ink-soft hover:text-brand-deep-text hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                >
                  <Phone className="h-3 w-3" weight="bold" />
                  {patient.phone}
                </a>
              ) : (
                <span className="italic text-ink-faint">Teléfono no registrado</span>
              )}
              {!archived && patient.overdue_session && (
                <span
                  title="La última sesión supera la frecuencia configurada"
                  className="inline-flex items-center gap-1 rounded border border-warning-border bg-warning-tint px-2 py-0.5 text-xs text-warning-text"
                >
                  <Warning className="h-3 w-3" weight="bold" />
                  Seguimiento requerido
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="-mr-1 flex flex-shrink-0 items-center gap-0.5">
          {archived ? (
            <>
              {onRestore && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRestore(patient);
                  }}
                  disabled={restoring}
                  title="Restaurar paciente"
                  aria-label={`Restaurar paciente ${patient.first_name} ${patient.last_name}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-brand-deep-text transition-colors hover:border-brand-border/40 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:opacity-50"
                >
                  {restoring ? (
                    <LoadingSpinner size="sm" className="text-current" />
                  ) : (
                    <ArrowCounterClockwise className="h-3.5 w-3.5" weight="regular" />
                  )}
                  Restaurar
                </button>
              )}
              {onPurge && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPurge(patient);
                  }}
                  title="Eliminar definitivamente"
                  aria-label={`Eliminar definitivamente a ${patient.first_name} ${patient.last_name}`}
                  className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
                >
                  <Trash className="h-4 w-4" weight="regular" />
                </button>
              )}
            </>
          ) : (
            <>
              {onEdit && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit(patient);
                  }}
                  title="Editar paciente"
                  aria-label={`Editar paciente ${patient.first_name} ${patient.last_name}`}
                  className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
                >
                  <PencilSimple className="h-4 w-4" weight="regular" />
                </button>
              )}
              {onArchive && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onArchive(patient);
                  }}
                  title="Archivar paciente"
                  aria-label={`Archivar paciente ${patient.first_name} ${patient.last_name}`}
                  className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
                >
                  <Archive className="h-4 w-4" weight="regular" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
