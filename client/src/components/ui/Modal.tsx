import { useFormDialogFocus } from './useFormDialogFocus';
import type { CSSProperties, ReactNode } from 'react';
import { X } from 'lucide-react';
import ModalPortal from '../ModalPortal';

const ACCENT_CLASS: Record<'brand' | 'danger' | 'none', string> = {
  brand: 'bg-[#3F5E4D]/70',
  danger: 'bg-danger-border',
  none: '',
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  iconClassName?: string;
  iconStyle?: CSSProperties;
  role?: 'dialog' | 'alertdialog';
  accent?: 'brand' | 'danger' | 'none';
  maxWidth?: string;
  closeDisabled?: boolean;
  bodyClassName?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export default function Modal({
  open,
  onClose,
  titleId,
  title,
  description,
  icon,
  iconClassName = 'text-brand-text',
  iconStyle,
  role = 'dialog',
  accent = 'brand',
  maxWidth = 'max-w-lg',
  closeDisabled = false,
  bodyClassName = 'min-h-0 flex-1 overflow-y-auto px-6 py-6',
  children,
  footer,
}: ModalProps) {
  useFormDialogFocus(open, titleId, () => { if (!closeDisabled) onClose(); });

  if (!open) return null;

  return (
    <ModalPortal>
      <div className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-4 backdrop-blur-[2px]">
        <div
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          className={`modal-panel-enter relative flex max-h-[calc(100vh-2rem)] w-full ${maxWidth} flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]`}
        >
          {accent !== 'none' && (
            <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-[2px] ${ACCENT_CLASS[accent]}`} />
          )}

          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-5">
            <div className="flex min-w-0 items-center gap-3">
              {icon && (
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted ${iconClassName}`}
                  style={iconStyle}
                >
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <h3 id={titleId} className="font-serif text-xl leading-snug tracking-tight text-ink">
                  {title}
                </h3>
                {description && <p className="mt-0.5 text-xs text-ink-muted">{description}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={closeDisabled}
              aria-label="Cerrar modal"
              className="rounded-md p-1.5 text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className={bodyClassName}>{children}</div>

          {footer && (
            <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              {footer}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
