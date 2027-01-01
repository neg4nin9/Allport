import { useLayoutEffect, useState, useId, useRef, type ButtonHTMLAttributes, type FormEvent, type ReactNode } from 'react';
import { WarningCircleIcon as WarningCircle, InfoIcon as Info } from '@phosphor-icons/react';
import { createPortal } from 'react-dom';

export function ErrorPopover({ message, children }: { message: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number; above: boolean; arrow: number; visible: boolean } | null>(null);

  useLayoutEffect(() => {
    setDismissed(false);
    if (!message) {
      setDismissed(false);
      setAnchor(null);
      setPosition(null);
      return;
    }
    const field = document.activeElement;
    if (!(field instanceof HTMLElement) || !field.hasAttribute('data-form-error') || children) {
      setAnchor(null);
      setPosition(null);
      ref.current?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const previousDescription = field.getAttribute('aria-describedby');
    const previousInvalid = field.getAttribute('aria-invalid');
    field.setAttribute('aria-describedby', [previousDescription, id].filter(Boolean).join(' '));
    field.setAttribute('aria-invalid', 'true');
    setAnchor(field);
    return () => {
      if (previousDescription === null) field.removeAttribute('aria-describedby');
      else field.setAttribute('aria-describedby', previousDescription);
      if (previousInvalid === null) field.removeAttribute('aria-invalid');
      else field.setAttribute('aria-invalid', previousInvalid);
      field.removeAttribute('data-form-error');
    };
  }, [message, id, children]);

  useLayoutEffect(() => {
    if (!anchor) return;
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(288, window.innerWidth - 24);
      const height = ref.current?.offsetHeight || 64;
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
      const above = rect.bottom + height + 12 > window.innerHeight && rect.top > height + 12;
      const scrollArea = anchor.closest('.overflow-y-auto');
      const bounds = scrollArea?.getBoundingClientRect();
      const visible = rect.bottom > Math.max(0, bounds?.top ?? 0) &&
        rect.top < Math.min(window.innerHeight, bounds?.bottom ?? window.innerHeight);
      setPosition({
        visible,
        left,
        top: above ? rect.top - height - 8 : rect.bottom + 8,
        above,
        arrow: Math.max(12, Math.min(rect.left + Math.min(rect.width / 2, 32) - left, width - 12)),
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [anchor, message]);

  if (!message || (dismissed && !anchor && !children)) return null;
  const content = (
    <div
      ref={ref}
      id={anchor ? undefined : id}
      role={anchor ? undefined : 'alert'}
      aria-hidden={anchor ? true : undefined}
      onClick={!children ? () => setDismissed(true) : undefined}
      style={anchor ? { position: 'fixed', top: position?.top ?? 0, left: position?.left ?? 0, width: 'min(288px, calc(100vw - 24px))', visibility: position?.visible ? 'visible' : 'hidden' } : undefined}
      className={`relative rounded-lg border border-danger-border bg-danger-tint px-4 py-3 text-[13px] leading-snug text-danger-text shadow-md ${
        anchor
          ? 'z-[100] cursor-pointer popover-enter popover-origin-center'
          : 'my-2 error-enter'
      }`}
    >
      <span
        aria-hidden="true"
        style={anchor && position ? { left: position.arrow } : undefined}
        className={`absolute h-2.5 w-2.5 rotate-45 border-danger-border bg-danger-tint ${anchor && position?.above ? '-bottom-1.5 border-b border-r' : '-top-1.5 border-l border-t'} ${anchor ? '' : 'left-5'}`}
      />
      <div className="flex items-start gap-2.5">
        <WarningCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {children}
    </div>
  );
  return anchor ? (
    <>
      <span id={id} role="alert" className="sr-only">{message}</span>
      {!dismissed && createPortal(content, document.body)}
    </>
  ) : content;
}

interface SubmitActionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  reason?: string;
}

export function SubmitAction({ reason, disabled, children, onClick, 'aria-describedby': describedBy, ...props }: SubmitActionProps) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [attempted, setAttempted] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [placement, setPlacement] = useState<{ top: number; left: number; arrow: number; below: boolean; visible: boolean } | null>(null);
  const showReason = attempted && Boolean(reason) && !disabled;

  useLayoutEffect(() => {
    if (!reason) {
      setAttempted(false);
      setDismissed(false);
    }
  }, [reason]);

  useLayoutEffect(() => {
    if (!showReason) {
      setPlacement(null);
      return;
    }
    const button = buttonRef.current;
    const form = button?.form;
    const fieldIds: Array<[string, string[]]> = [
      ['paciente', ['appointment-patient-search']],
      ['apellido', ['patient-last-name']],
      ['nombre', ['patient-first-name', 'user-full-name', 'tpl-name']],
      ['correo', ['user-email', 'email']],
      ['título', ['goal-title', 'notification-title', 'appointment-title']],
      ['destinatario', ['notification-recipient']],
      ['fecha', ['notification-scheduled-at', 'session-date']],
      ['actual', ['change-password-current', 'delete-account-password']],
      ['confirma', ['change-password-confirm']],
      ['coinciden', ['change-password-confirm']],
      ['contraseña', ['change-password-new', 'user-password', 'password']],
      ['mayúscula', ['change-password-new']],
      ['número', ['change-password-new']],
    ];
    const scope = form || button?.parentElement?.parentElement;
    const match = fieldIds.find(([term]) => reason?.toLowerCase().includes(term));
    const field = match?.[1].map((id) => document.getElementById(id))
      .find((element) => element && scope?.contains(element))
      || scope?.querySelector<HTMLElement>('input:invalid, select:invalid, textarea:invalid')
      || scope?.querySelector<HTMLElement>('textarea');
    field?.setAttribute('data-submit-error', 'true');
    const update = () => {
      const button = buttonRef.current;
      const bubble = bubbleRef.current;
      if (!button || !bubble) return;
      const rect = button.getBoundingClientRect();
      const width = bubble.offsetWidth;
      const height = bubble.offsetHeight;
      const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
      const below = rect.top < height + 12 && window.innerHeight - rect.bottom >= rect.top;
      const top = below ? rect.bottom + 8 : rect.top - height - 8;
      const scrollArea = button.closest('.overflow-y-auto');
      const bounds = scrollArea?.getBoundingClientRect();
      const visible = rect.bottom > Math.max(0, bounds?.top ?? 0) &&
        rect.top < Math.min(window.innerHeight, bounds?.bottom ?? window.innerHeight);
      setPlacement({
        top: Math.max(8, Math.min(top, window.innerHeight - height - 8)),
        left,
        arrow: Math.max(12, Math.min(rect.left + rect.width / 2 - left, width - 12)),
        below,
        visible,
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const observer = new ResizeObserver(update);
    if (bubbleRef.current) observer.observe(bubbleRef.current);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      observer.disconnect();
      field?.removeAttribute('data-submit-error');
    };
  }, [showReason, reason]);

  return (
    <div className="inline-flex">
      <button
        {...props}
        ref={buttonRef}
        disabled={disabled || showReason}
        aria-describedby={[describedBy, showReason ? id : undefined].filter(Boolean).join(' ') || undefined}
        onClick={(event) => {
          if (reason) {
            event.preventDefault();
            setDismissed(false);
            setAttempted(true);
            return;
          }
          onClick?.(event);
        }}
      >
        {children}
      </button>
      {showReason && (
        <>
          <span id={id} role="alert" className="sr-only">{reason}</span>
          {!dismissed && createPortal(
            <div
              ref={bubbleRef}
              aria-hidden="true"
              onClick={() => setDismissed(true)}
              className="cursor-pointer fixed z-[100] flex max-w-[min(18rem,calc(100vw-24px))] items-start gap-2 rounded-lg border border-danger-border bg-danger-tint px-3 py-2 text-xs leading-snug text-danger-text shadow-lg popover-enter popover-origin-center"
              style={{
                top: placement?.top ?? 0,
                left: placement?.left ?? 0,
                visibility: placement?.visible ? 'visible' : 'hidden',
              }}
            >
              <span
                className={`absolute h-2.5 w-2.5 rotate-45 border-danger-border bg-danger-tint ${placement?.below ? '-top-1.5 border-l border-t' : '-bottom-1.5 border-b border-r'}`}
                style={{ left: placement?.arrow ?? 12 }}
              />
              <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{reason}</span>
            </div>,
            document.body
          )}
        </>
      )}
    </div>
  );
}

export function handleFormInvalid(event: FormEvent<HTMLFormElement>, setError: (message: string) => void) {
  event.preventDefault();
  const field = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  const first = event.currentTarget.querySelector(':invalid');
  if (field !== first) return;
  const label = field.labels?.[0]?.textContent?.replace(/\s*\*\s*/g, '').trim() || 'este campo';
  const validity = field.validity;
  const detail = validity.valueMissing ? 'es obligatorio' :
    validity.typeMismatch ? 'tiene un formato no válido' :
    validity.rangeUnderflow || validity.rangeOverflow ? 'está fuera del rango permitido' :
    validity.tooShort ? 'no tiene la longitud mínima' : 'contiene un valor no válido';
  setError(`Revisa ${label}, ${detail}.`);
  field.setAttribute('data-form-error', 'true');
  field.focus();
}

export function focusFormField(id: string, message: string, setError: (message: string) => void) {
  const field = document.getElementById(id);
  if (field) {
    field.setAttribute('data-form-error', 'true');
    field.focus();
  }
  setError(message);
}
