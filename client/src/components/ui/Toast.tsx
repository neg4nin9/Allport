import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, Info, WarningCircle, XIcon as X } from '@phosphor-icons/react';

type ToastProps = {
  message: string;
  variant?: 'success' | 'error' | 'info';
  onClose: () => void;
};

const variantStyles = {
  success: {
    border: 'border-[#6BA57F]',
    icon: CheckCircle,
    iconClass: 'text-[#43845C] dark:text-[#91CBA4]',
  },
  error: {
    border: 'border-[#D9A39C]',
    icon: WarningCircle,
    iconClass: 'text-[#B84C42] dark:text-[#F0A49C]',
  },
  info: {
    border: 'border-line-strong',
    icon: Info,
    iconClass: 'text-ink-subtle',
  },
} as const;

export default function Toast({ message, variant = 'info', onClose }: ToastProps) {
  const onCloseRef = useRef(onClose);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    setClosing(false);
    const timeout = window.setTimeout(() => setClosing(true), 4000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  useEffect(() => {
    if (!closing) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timeout = window.setTimeout(() => onCloseRef.current(), reducedMotion ? 0 : 260);
    return () => window.clearTimeout(timeout);
  }, [closing]);

  const { border, icon: Icon, iconClass } = variantStyles[variant];

  // Se monta en un portal para no participar del layout del contenedor
  // (evita saltos en utilidades como space-y-* al aparecer/desaparecer).
  return createPortal(
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={`toast-slide ${closing ? 'toast-slide-out' : 'toast-slide-in'} fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto flex w-max max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-lg border bg-surface px-3 py-2 text-ink shadow-lg sm:bottom-4 sm:left-auto sm:right-4 sm:mx-0 sm:max-w-sm ${border}`}
    >
      <Icon
        className={`h-5 w-5 shrink-0 ${iconClass}`}
        weight="fill"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">
        {message}
      </span>
      <button
        type="button"
        onClick={() => setClosing(true)}
        aria-label="Cerrar notificación"
        className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>,
    document.body
  );
}
