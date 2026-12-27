import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { XIcon as X } from '@phosphor-icons/react';

type ToastProps = {
  message: string;
  variant?: 'success' | 'error' | 'info';
  onClose: () => void;
};

const variantClasses = {
  success: 'border-[#6BA57F]/60',
  error: 'border-[#D9A39C]/70',
  info: 'border-[#8FBF9F]/50',
};

export default function Toast({ message, variant = 'info', onClose }: ToastProps) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const timeout = window.setTimeout(() => onCloseRef.current(), 4000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  // Se monta en un portal para no participar del layout del contenedor
  // (evita saltos en utilidades como space-y-* al aparecer/desaparecer).
  return createPortal(
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={`fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border bg-[#2F5A3F] px-4 py-3 text-[#F7F4EE] shadow-lg sm:inset-x-auto sm:bottom-6 sm:right-6 ${variantClasses[variant]}`}
    >
      <span className="text-sm">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar notificación"
        className="rounded p-0.5 text-[#D5E4D8] transition-colors hover:bg-[#3B6E4D] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9D8C3]/60"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>,
    document.body
  );
}
