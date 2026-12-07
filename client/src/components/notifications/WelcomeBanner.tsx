import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Sparkles, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import type { Notification } from '../../types/notification';

const WELCOME_TYPE = 'welcome';

/**
 * Banner prioritario para la notificación de bienvenida de cuentas nuevas.
 *
 * La notificación se genera en `POST /api/users` con `type = 'welcome'`.
 * Mientras siga sin leer se muestra por encima del contenido de cualquier
 * página; al descartarla o al abrir Ajustes desde el banner se marca como
 * leída y deja de aparecer.
 */
export default function WelcomeBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [welcome, setWelcome] = useState<Notification | null>(null);
  const [isDismissing, setIsDismissing] = useState(false);

  useEffect(() => {
    if (!user) {
      setWelcome(null);
      return;
    }

    let cancelled = false;

    notificationService
      .getAll({
        type: WELCOME_TYPE,
        scope: 'received',
        unreadOnly: true,
        limit: 1,
      })
      .then((items) => {
        if (!cancelled) setWelcome(items[0] ?? null);
      })
      .catch(() => {
        // El banner es un extra; si falla la carga no se interrumpe la app.
        if (!cancelled) setWelcome(null);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const markAsRead = useCallback(async () => {
    if (!welcome) return;
    try {
      await notificationService.markAsRead(welcome.id);
    } catch {
      // La notificación permanecerá sin leer y volverá a mostrarse más tarde.
    }
  }, [welcome]);

  const handleDismiss = async () => {
    if (isDismissing) return;
    setIsDismissing(true);
    try {
      await markAsRead();
    } finally {
      setWelcome(null);
      setIsDismissing(false);
    }
  };

  const handleOpenSettings = async () => {
    if (isDismissing) return;
    setIsDismissing(true);
    try {
      await markAsRead();
    } finally {
      setWelcome(null);
      setIsDismissing(false);
      navigate('/ajustes');
    }
  };

  if (!welcome) return null;

  return (
    <div
      role="region"
      aria-label="Notificación de bienvenida"
      className="mb-5 overflow-hidden rounded-lg border border-success-border border-l-4 border-l-brand-border bg-success-tint"
    >
      <div className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-success-border bg-surface text-brand-text">
          <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-brand-deeper-text/70">
            Bienvenida
          </p>
          <h2 className="mt-0.5 font-serif text-[15px] leading-snug text-ink">
            {welcome.title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-subtle">
            {welcome.message ??
              'Tu cuenta está lista. Te recomendamos cambiar tu contraseña inicial desde Ajustes.'}
          </p>

          <button
            type="button"
            onClick={handleOpenSettings}
            disabled={isDismissing}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-brand-border bg-[#3F5E4D] px-3 py-1.5 text-xs font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Cambiar mi contraseña
          </button>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          disabled={isDismissing}
          aria-label="Descartar notificación de bienvenida"
          title="Descartar"
          className="shrink-0 rounded-md p-1.5 text-success-muted-text transition-colors hover:bg-success-tint-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
