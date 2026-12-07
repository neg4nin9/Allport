import { useState, type ReactNode } from 'react';
import {
  type LucideIcon,
  Settings,
  UserRound,
  ShieldCheck,
  Palette,
  Mail,
  IdCard,
  CalendarDays,
  KeyRound,
  CheckCircle2,
  Check,
  Monitor,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme, type ThemeMode } from '../../contexts/ThemeContext';
import type { UserRole } from '../../types/auth';
import ChangePasswordModal from '../../components/users/ChangePasswordModal';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  therapist: 'Terapeuta',
  assistant: 'Asistente',
};

const SECTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'cuenta', label: 'Cuenta', icon: UserRound },
  { id: 'seguridad', label: 'Seguridad', icon: ShieldCheck },
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
];

interface SettingsSectionProps {
  id: string;
  index: string;
  title: string;
  description: string;
  icon: LucideIcon;
  children: ReactNode;
}

function SettingsSection({
  id,
  index,
  title,
  description,
  icon: Icon,
  children,
}: SettingsSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 rounded-lg border border-line border-t-2 border-t-brand-border/70 bg-surface"
    >
      <div className="flex items-start gap-3 border-b border-line-soft px-5 py-4 sm:px-6">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text">
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            Sección {index}
          </p>
          <h2
            id={`${id}-title`}
            className="mt-0.5 font-serif text-lg leading-snug tracking-tight text-ink"
          >
            {title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
            {description}
          </p>
        </div>
      </div>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

interface DetailRowProps {
  icon: LucideIcon;
  label: string;
  value: string;
}

function DetailRow({ icon: Icon, label, value }: DetailRowProps) {
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Icon
        className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <dt className="text-[10px] font-medium uppercase tracking-[0.14em] text-ink-faint">
          {label}
        </dt>
        <dd className="mt-0.5 truncate text-sm text-ink">{value}</dd>
      </div>
    </div>
  );
}

const THEME_OPTIONS: {
  id: ThemeMode;
  label: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    id: 'light',
    label: 'Claro',
    description: 'Papel cálido para salas bien iluminadas.',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Oscuro',
    description: 'Reduce el brillo en uso prolongado.',
    icon: Moon,
  },
  {
    id: 'system',
    label: 'Sistema',
    description: 'Sigue la preferencia del dispositivo.',
    icon: Monitor,
  },
];

function ThemeSelector() {
  const { theme, setTheme } = useTheme();

  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Tema de la aplicación"
        className="grid gap-2 sm:grid-cols-3"
      >
        {THEME_OPTIONS.map(({ id, label, description, icon: Icon }) => {
          const selected = theme === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(id)}
              className={`group relative flex items-start gap-3 rounded-md border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
                selected
                  ? 'border-brand-border bg-success-tint'
                  : 'border-line bg-surface hover:border-line-emphasis hover:bg-surface-raised'
              }`}
            >
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border ${
                  selected
                    ? 'border-brand-border/40 bg-surface text-brand-text'
                    : 'border-line bg-surface-muted text-ink-muted'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span
                  className={`block text-sm font-medium ${
                    selected ? 'text-brand-deep-text' : 'text-ink'
                  }`}
                >
                  {label}
                </span>
                <span className="mt-0.5 block text-[12px] leading-snug text-ink-muted">
                  {description}
                </span>
              </span>
              {selected && (
                <Check
                  className="absolute right-3 top-3 h-4 w-4 text-brand-text"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-ink-faint">
        Tu preferencia se guarda en este dispositivo y se aplica la próxima vez
        que abras la aplicación.
      </p>
    </div>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const openPasswordModal = () => {
    setPasswordSaved(false);
    setIsPasswordModalOpen(true);
  };

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '—';

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="border-b border-line pb-5">
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-ink">
            <Settings className="h-6 w-6 text-brand-text" strokeWidth={1.75} />
            Ajustes
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Configura tu cuenta y las preferencias de la aplicación.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
          {/* Section navigation */}
          <nav
            aria-label="Secciones de ajustes"
            className="hidden lg:block"
          >
            <div className="sticky top-24">
              <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.18em] text-ink-faint">
                Ajustes
              </p>
              <ul className="space-y-1">
                {SECTIONS.map(({ id, label, icon: Icon }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="group flex items-center gap-3 rounded-md border border-transparent px-3 py-2.5 text-[13px] font-medium text-ink-soft transition-colors hover:border-line hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    >
                      <Icon
                        className="h-4 w-4 flex-shrink-0 text-ink-faint transition-colors group-hover:text-brand-text"
                        strokeWidth={1.75}
                      />
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          {/* Sections */}
          <div className="space-y-5">
            <SettingsSection
              id="cuenta"
              index="01"
              title="Cuenta"
              description="Información del usuario con el que has iniciado sesión."
              icon={UserRound}
            >
              <dl className="divide-y divide-line-soft">
                <DetailRow icon={UserRound} label="Nombre" value={user?.full_name || '—'} />
                <DetailRow icon={Mail} label="Correo electrónico" value={user?.email || '—'} />
                <DetailRow
                  icon={IdCard}
                  label="Rol"
                  value={user ? ROLE_LABELS[user.role] || user.role : '—'}
                />
                <DetailRow icon={CalendarDays} label="Miembro desde" value={memberSince} />
              </dl>
            </SettingsSection>

            <SettingsSection
              id="seguridad"
              index="02"
              title="Seguridad"
              description="Gestiona la contraseña y la protección de tu cuenta."
              icon={ShieldCheck}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <KeyRound
                    className="mt-0.5 h-4 w-4 shrink-0 text-ink-faint"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm text-ink">Contraseña</p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
                      Actualiza la contraseña con la que accedes a la aplicación.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openPasswordModal}
                  disabled={!user}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-brand-border bg-[#3F5E4D] px-4 py-2 text-sm font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:border-line-soft disabled:bg-surface-hover disabled:text-ink-faint"
                >
                  <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Cambiar contraseña
                </button>
              </div>

              {passwordSaved && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2.5 rounded-md border border-success-border bg-success-tint px-3.5 py-3 text-[13px] leading-snug text-success-text"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tu contraseña se actualizó correctamente.</span>
                </div>
              )}
            </SettingsSection>

            <SettingsSection
              id="apariencia"
              index="03"
              title="Apariencia"
              description="Personaliza el aspecto visual de la aplicación."
              icon={Palette}
            >
              <ThemeSelector />
            </SettingsSection>
          </div>
        </div>
      </div>

      {user && (
        <ChangePasswordModal
          isOpen={isPasswordModalOpen}
          onClose={() => setIsPasswordModalOpen(false)}
          userId={user.id}
          userName={user.full_name}
          onSuccess={() => setPasswordSaved(true)}
        />
      )}
    </>
  );
}
