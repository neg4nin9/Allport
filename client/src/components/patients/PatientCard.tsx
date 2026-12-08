import { Link } from 'react-router-dom';
import { Phone, Mail, HeartPulse, Eye, Edit2, Trash2, Archive, RotateCcw, AlertTriangle } from 'lucide-react';
import type { Patient } from '../../types/patient';

function calculateAge(dobString: string | null): number | null {
  if (!dobString) return null;
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
}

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
  const age = calculateAge(patient.dob);
  const initials = `${patient.first_name[0] || ''}${patient.last_name[0] || ''}`.toUpperCase();
  const archived = variant === 'archived' || patient.status === 'archived';

  return (
    <div className="group relative flex flex-col justify-between rounded-lg border border-line bg-surface p-5 transition-colors hover:border-brand-border/40 hover:bg-surface">
      <div>
        {/* Avatar & Name */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-sm font-semibold tracking-wide text-brand-text">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/pacientes/${patient.id}`}
                  className="line-clamp-1 text-base font-semibold text-ink decoration-brand-border/40 underline-offset-2 transition-colors hover:text-brand-deep-text hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                >
                  {patient.first_name} {patient.last_name}
                </Link>
                {archived && (
                  <span className="inline-flex items-center gap-1 rounded border border-warning-border bg-warning-tint px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-warning-text">
                    <Archive className="h-2.5 w-2.5" strokeWidth={2} />
                    Archivado
                  </span>
                )}
                {!archived && patient.overdue_session && (
                  <span
                    title="La última sesión supera la frecuencia configurada"
                    className="inline-flex items-center gap-1 rounded border border-danger-border bg-danger-tint px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-danger-text"
                  >
                    <AlertTriangle className="h-2.5 w-2.5" strokeWidth={2} />
                    Seguimiento
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                {age !== null ? (
                  <span className="font-medium tabular-nums text-ink-soft">{age} años</span>
                ) : (
                  <span className="italic text-ink-faint">Edad sin especificar</span>
                )}
                {patient.dob && (
                  <>
                    <span aria-hidden="true" className="text-[#C9C2B8]">·</span>
                    <span className="font-mono text-[11px] tabular-nums text-ink-ghost">{patient.dob}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Contact */}
        <div className="mt-4 space-y-1.5 border-t border-line-soft pt-3 text-xs text-ink-soft">
          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 flex-shrink-0 text-ink-ghost" strokeWidth={1.75} />
            {patient.phone
              ? (
                <a
                  href={`tel:${patient.phone}`}
                  className="tabular-nums transition-colors hover:text-brand-deep-text hover:underline hover:underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                >
                  {patient.phone}
                </a>
              )
              : <span className="italic text-ink-faint">Sin teléfono</span>}
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 flex-shrink-0 text-ink-ghost" strokeWidth={1.75} />
            {patient.email
              ? (
                <a
                  href={`mailto:${patient.email}`}
                  className="truncate transition-colors hover:text-brand-deep-text hover:underline hover:underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                >
                  {patient.email}
                </a>
              )
              : <span className="italic text-ink-faint">Sin correo</span>}
          </div>
          {patient.emergency_contact_name && (
            <div className="flex items-center gap-2">
              <HeartPulse className="h-3.5 w-3.5 flex-shrink-0 text-danger-text" strokeWidth={1.75} />
              <span className="truncate">
                <span className="text-ink-ghost">Emergencia:</span>{' '}
                {patient.emergency_contact_name}
                {patient.emergency_contact_phone ? (
                  <span className="tabular-nums text-ink-ghost"> ({patient.emergency_contact_phone})</span>
                ) : ''}
              </span>
            </div>
          )}
        </div>

        {/* Medical History Snippet */}
        {patient.medical_history && (
          <div className="mt-3 border-l-2 border-line-emphasis pl-3 text-xs leading-relaxed text-ink-soft line-clamp-2">
            <strong className="text-[11px] font-medium uppercase tracking-wider text-ink-ghost">
              Antecedentes
            </strong>{' '}
            {patient.medical_history}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center justify-between gap-2 border-t border-line-soft pt-3">
        <Link
          to={`/pacientes/${patient.id}`}
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-brand-deep-text transition-colors hover:border-brand-border/40 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
        >
          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
          Ver Perfil
        </Link>
        <div className="flex items-center gap-1">
          {archived ? (
            <>
              {onRestore && (
                <button
                  type="button"
                  onClick={() => onRestore(patient)}
                  disabled={restoring}
                  title="Restaurar paciente"
                  aria-label={`Restaurar paciente ${patient.first_name} ${patient.last_name}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-brand-deep-text transition-colors hover:border-brand-border/40 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:opacity-50"
                >
                  {restoring ? (
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  Restaurar
                </button>
              )}
              {onPurge && (
                <button
                  type="button"
                  onClick={() => onPurge(patient)}
                  title="Eliminar definitivamente"
                  aria-label={`Eliminar definitivamente a ${patient.first_name} ${patient.last_name}`}
                  className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
              )}
            </>
          ) : (
            <>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(patient)}
                  title="Editar paciente"
                  aria-label={`Editar paciente ${patient.first_name} ${patient.last_name}`}
                  className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
                >
                  <Edit2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
              )}
              {onArchive && (
                <button
                  type="button"
                  onClick={() => onArchive(patient)}
                  title="Archivar paciente"
                  aria-label={`Archivar paciente ${patient.first_name} ${patient.last_name}`}
                  className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
                >
                  <Archive className="h-4 w-4" strokeWidth={1.75} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
