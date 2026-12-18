import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

type ToastProps = {
  message: string;
  variant?: 'success' | 'error' | 'info';
  onClose: () => void;
};

const variantClasses = {
  success: 'border-success-border/40',
  error: 'border-danger-border/50',
  info: 'border-brand-border/30',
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

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={`fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border bg-[#2C2824] px-4 py-3 text-[#F7F4EE] shadow-lg sm:inset-x-auto sm:bottom-6 sm:right-6 ${variantClasses[variant]}`}
    >
      <span className="text-sm">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar notificación"
        className="rounded p-0.5 text-[#C9C2B8] transition-colors hover:bg-[#3A352F] hover:text-[#F7F4EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB59C]/50"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
