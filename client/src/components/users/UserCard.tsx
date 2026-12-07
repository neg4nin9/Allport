import { Mail, CalendarDays, Edit2, KeyRound, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { User } from '../../types/user';
import type { UserRole } from '../../types/auth';

const ROLE_STYLES: Record<UserRole, { label: string; badge: string }> = {
  admin: {
    label: 'Administrador',
    badge: 'border-info-border bg-info-tint text-info-text',
  },
  therapist: {
    label: 'Terapeuta',
    badge: 'border-success-border bg-success-tint text-brand-text',
  },
  assistant: {
    label: 'Asistente',
    badge: 'border-warning-border bg-warning-tint-strong text-warning-accent2-text',
  },
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

interface Props {
  user: User;
  onEdit: (user: User) => void;
  onChangePassword: (user: User) => void;
  onDelete: (user: User) => void;
}

export default function UserCard({ user, onEdit, onChangePassword, onDelete }: Props) {
  const { user: currentUser } = useAuth();
  const isSelf = currentUser?.id === user.id;
  const roleStyle = ROLE_STYLES[user.role];
  const initials = getInitials(user.full_name);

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
              <h3 className="line-clamp-1 text-base font-semibold text-ink">
                {user.full_name}
                {isSelf && (
                  <span className="ml-2 align-middle text-[11px] font-normal italic text-ink-faint">
                    (tú)
                  </span>
                )}
              </h3>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-[0.04em] ${roleStyle.badge}`}
                >
                  {roleStyle.label}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Contact & metadata */}
        <div className="mt-4 space-y-1.5 border-t border-line-soft pt-3 text-xs text-ink-soft">
          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 flex-shrink-0 text-ink-ghost" strokeWidth={1.75} />
            <a
              href={`mailto:${user.email}`}
              className="truncate transition-colors hover:text-brand-deep-text hover:underline hover:underline-offset-2 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
            >
              {user.email}
            </a>
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 flex-shrink-0 text-ink-ghost" strokeWidth={1.75} />
            <span className="font-mono text-[11px] tabular-nums text-ink-ghost">
              Alta: {formatCreatedAt(user.created_at)}
            </span>
          </div>
          {user.role === 'assistant' && (
            <div className="flex items-center gap-2">
              <UserRound className="h-3.5 w-3.5 flex-shrink-0 text-ink-ghost" strokeWidth={1.75} />
              <span className="truncate text-[11px] text-ink-soft">
                Tutor:{' '}
                {user.tutor_name ? (
                  user.tutor_name
                ) : (
                  <span className="italic text-ink-faint">Sin tutor asignado</span>
                )}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
        <button
          type="button"
          onClick={() => onEdit(user)}
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-brand-deep-text transition-colors hover:border-brand-border/40 hover:bg-success-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted"
        >
          <Edit2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          Editar
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangePassword(user)}
            title="Cambiar contraseña"
            aria-label={`Cambiar contraseña de ${user.full_name}`}
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip"
          >
            <KeyRound className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(user)}
            disabled={isSelf}
            title={isSelf ? 'No puedes eliminar tu propia cuenta' : 'Eliminar usuario'}
            aria-label={`Eliminar usuario ${user.full_name}`}
            className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-danger-tint hover:text-danger-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong disabled:cursor-not-allowed disabled:text-[#C9C2B8] disabled:hover:bg-transparent disabled:hover:text-[#C9C2B8]"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
