import { useFormDialogFocus } from './useFormDialogFocus';
import type { CSSProperties, ReactNode } from 'react';
import { XIcon as X } from '@phosphor-icons/react';
import ModalPortal from '../ModalPortal';
import { usePresence } from '../../hooks/usePresence';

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
  mobileSheet?: boolean;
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
  bodyClassName,
  children,
  footer,
  mobileSheet = false,
}: ModalProps) {
  const { mounted, exiting } = usePresence(open, 150);
  useFormDialogFocus(open, titleId, () => { if (!closeDisabled) onClose(); });

  if (!mounted) return null;

  const resolvedBodyClassName =
    bodyClassName ??
    (mobileSheet
      ? 'min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6'
      : 'min-h-0 flex-1 overflow-y-auto px-6 py-6');

  return (
    <ModalPortal>
      <div
        className={`fixed inset-0 z-50 flex justify-center overflow-y-auto bg-[#2C2824]/40 backdrop-blur-[2px] ${
          mobileSheet ? 'items-end p-0 sm:items-center sm:p-4' : 'items-center p-4'
        } ${exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'}`}
      >
        <div
          role={role}
          aria-modal={!exiting}
          aria-labelledby={titleId}
          aria-hidden={exiting || undefined}
          ref={(element) => { element?.toggleAttribute('inert', exiting); }}
          className={`relative flex w-full ${maxWidth} flex-col overflow-hidden border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)] ${
            mobileSheet
              ? 'modal-sheet max-h-[calc(100dvh-2rem)] rounded-t-2xl border-x-0 border-b-0 sm:rounded-lg sm:border-x sm:border-b'
              : 'max-h-[calc(100vh-2rem)] rounded-lg'
          } ${exiting ? 'modal-panel-exit' : 'modal-panel-enter'}`}
        >
          {accent !== 'none' && (
            <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-[2px] ${ACCENT_CLASS[accent]}`} />
          )}

          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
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
                <h3
                  id={titleId}
                  className={`font-serif leading-snug tracking-tight text-ink ${mobileSheet ? 'text-lg sm:text-xl' : 'text-xl'}`}
                >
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
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-ghost transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-chip disabled:cursor-not-allowed disabled:opacity-50 sm:h-auto sm:w-auto sm:p-1.5"
            >
              <X className="h-4 w-4" weight="regular" />
            </button>
          </div>

          <div className={resolvedBodyClassName}>{children}</div>

          {footer && (
            <div
              className={`flex shrink-0 flex-col gap-3 border-t border-line bg-surface-raised/60 px-5 pt-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
                mobileSheet ? 'pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4' : 'pb-4'
              }`}
            >
              {footer}
            </div>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
