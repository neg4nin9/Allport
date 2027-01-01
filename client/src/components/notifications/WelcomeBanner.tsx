import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyIcon as Key, XIcon as X } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import type { Notification } from '../../types/notification';
import { usePresence } from '../../hooks/usePresence';

const WELCOME_TYPE = 'welcome';

export default function WelcomeBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [welcome, setWelcome] = useState<Notification | null>(null);
  const [isDismissing, setIsDismissing] = useState(false);
  const lastWelcomeRef = useRef<Notification | null>(null);
  if (!user) lastWelcomeRef.current = null;
  if (welcome && user) lastWelcomeRef.current = welcome;
  const hasWelcome = Boolean(user && welcome);
  const visibleWelcome = hasWelcome ? welcome : user ? lastWelcomeRef.current : null;
  const { mounted, exiting } = usePresence(hasWelcome, 180);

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

  if (!mounted || !visibleWelcome) return null;

  return (
    <div
      role="region"
      aria-label="Notificación de bienvenida"
      className={`mb-5 overflow-hidden rounded-lg border border-success-border border-l-4 border-l-brand-border bg-success-tint ${
        exiting ? 'banner-exit' : 'banner-enter--top'
      }`}
    >
      <div className="flex items-start gap-3.5 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="mt-0.5 font-serif text-[15px] leading-snug text-ink">
            {visibleWelcome.title}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-subtle">
            {visibleWelcome.message ??
              'Tu cuenta está lista. Te recomendamos cambiar tu contraseña inicial desde Ajustes.'}
          </p>

          <button
            type="button"
            onClick={handleOpenSettings}
            disabled={isDismissing}
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-brand-border bg-[#3F5E4D] px-3 py-1.5 text-xs font-medium text-[#FDFCFA] transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:bg-[#2E4739] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Key className="h-3.5 w-3.5" weight="regular" aria-hidden="true" />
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
          <X className="h-4 w-4" weight="regular" />
        </button>
      </div>
    </div>
  );
}
