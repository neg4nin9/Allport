import { useEffect, useRef, useState } from 'react';
import { CheckIcon as Check, CaretDownIcon as CaretDown } from '@phosphor-icons/react';
import type { AppointmentStatus } from '../../types/appointment';
import { APPOINTMENT_STATUS_CONFIG } from '../../types/appointment';
import { usePresence } from '../../hooks/usePresence';
import { LoadingSpinner } from '../ui/Loading';

const STATUS_ORDER: AppointmentStatus[] = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
];

const STATUS_STYLES: Record<
  AppointmentStatus,
  { bg: string; border: string; text: string; accent: string }
> = {
  pending: {
    bg: 'bg-warning-tint',
    border: 'border-warning-border',
    text: 'text-warning-text',
    accent: 'border-l-warning-border',
  },
  confirmed: {
    bg: 'bg-success-tint',
    border: 'border-success-border',
    text: 'text-success-text',
    accent: 'border-l-success-border',
  },
  completed: {
    bg: 'bg-surface-elevated',
    border: 'border-line-emphasis',
    text: 'text-ink-soft',
    accent: 'border-l-line-emphasis',
  },
  cancelled: {
    bg: 'bg-danger-tint',
    border: 'border-danger-border',
    text: 'text-danger-text',
    accent: 'border-l-danger-border',
  },
  no_show: {
    bg: 'bg-surface-raised',
    border: 'border-line-emphasis',
    text: 'text-ink-muted',
    accent: 'border-l-line-emphasis',
  },
};

interface AppointmentStatusBadgeProps {
  status: AppointmentStatus;
  onChange?: (status: AppointmentStatus) => void | Promise<void>;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  className?: string;
}

export default function AppointmentStatusBadge({
  status,
  onChange,
  size = 'sm',
  align = 'right',
  className = '',
}: AppointmentStatusBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { mounted: menuMounted, exiting: menuExiting } = usePresence(isOpen, 120);

  const config = APPOINTMENT_STATUS_CONFIG[status] ?? APPOINTMENT_STATUS_CONFIG.confirmed;
  const style = STATUS_STYLES[status] ?? STATUS_STYLES.confirmed;
  const interactive = Boolean(onChange);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleSelect = async (nextStatus: AppointmentStatus) => {
    setIsOpen(false);
    triggerRef.current?.focus();
    if (!onChange || nextStatus === status || isUpdating) return;
    setIsUpdating(true);
    try {
      await onChange(nextStatus);
    } finally {
      setIsUpdating(false);
    }
  };

  const sizeClasses =
    size === 'md' ? 'px-3 py-1.5 text-xs' : 'px-2 py-0.5 text-[11px]';
  const badgeClasses = `inline-flex items-center gap-1.5 rounded border border-l-[3px] font-semibold tracking-[0.04em] ${sizeClasses} ${style.accent} ${style.bg} ${style.border} ${style.text}`;

  if (!interactive) {
    return <span className={`${badgeClasses} ${className}`}>{config.label}</span>;
  }

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') setIsOpen(false);
      }}
      className={`relative inline-block ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        disabled={isUpdating}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title="Cambiar estado"
        className={`${badgeClasses} cursor-pointer transition-[color,background-color,border-color,box-shadow,transform] duration-150 hover:brightness-[0.98] active:scale-[0.98] motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-wait disabled:opacity-70`}
      >
        {isUpdating ? (
          <>
            <LoadingSpinner className="h-3 w-3" />
            <span className="fade-enter">Actualizando</span>
          </>
        ) : (
          <span key={status} className="fade-enter">{config.label}</span>
        )}
        <CaretDown
          className={`h-3 w-3 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          weight="bold"
        />
      </button>

      {menuMounted && (
        <div
          role="menu"
          aria-hidden={menuExiting || undefined}
          ref={(element) => { element?.toggleAttribute('inert', menuExiting); }}
          className={`absolute z-40 mt-1.5 w-44 rounded-lg border border-line bg-surface p-1.5 shadow-lg ${
            menuExiting ? 'popover-exit' : 'popover-enter'
          } ${
            align === 'left' ? 'left-0' : 'right-0'
          } ${align === 'left' ? 'popover-origin-left' : ''}`}
        >
          {STATUS_ORDER.map((st) => {
            const stConfig = APPOINTMENT_STATUS_CONFIG[st];
            const stStyle = STATUS_STYLES[st];
            const isCurrent = st === status;

            return (
              <button
                key={st}
                type="button"
                role="menuitem"
                onClick={() => handleSelect(st)}
                disabled={isUpdating}
                className={`flex w-full items-center justify-between gap-2 rounded-md border-l-[3px] px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 disabled:opacity-60 ${stStyle.accent} ${
                  isCurrent
                    ? `${stStyle.bg} ${stStyle.text} font-semibold`
                    : 'text-ink-soft hover:bg-surface-raised hover:text-ink'
                }`}
              >
                <span>{stConfig.label}</span>
                {isCurrent && (
                  <Check className="h-3.5 w-3.5 shrink-0" weight="bold" aria-label="Actual" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
