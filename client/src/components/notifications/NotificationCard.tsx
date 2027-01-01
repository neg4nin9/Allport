import {
  useEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import DynamicCollapsible from '../ui/DynamicCollapsible';
import { usePresence } from '../../hooks/usePresence';
import { BellRingingIcon as BellRinging, CaretDownIcon as CaretDown, DotsThreeVerticalIcon as DotsThreeVertical, PencilIcon as Pencil, PaperPlaneTiltIcon as PaperPlaneTilt, TrashIcon as Trash } from '@phosphor-icons/react';
import type { Notification } from '../../types/notification';
import {
  formatNotificationCardDate,
  formatNotificationDateTime,
  type NotificationCardGroup,
} from '../../utils/notifications';

export type NotificationCardScope = 'received' | 'sent';

export interface NotificationCardProps {
  notification: Notification;
  scope: NotificationCardScope;
  groupKey: NotificationCardGroup;
  isExpanded: boolean;
  isOwnNotification: boolean;
  menuOpen: boolean;
  menuPosition: { top: number; right: number };
  onToggle: (notification: Notification) => void;
  onOpenEdit: (notification: Notification) => void;
  onRequestDelete: (notification: Notification) => void;
  onToggleMenu: (target: HTMLButtonElement, notification: Notification) => void;
  onOpenMenu: (rect: DOMRect, notification: Notification) => void;
  onCloseMenu: () => void;
}

export default function NotificationCard({
  notification,
  scope,
  groupKey,
  isExpanded,
  isOwnNotification,
  menuOpen,
  menuPosition,
  onToggle,
  onOpenEdit,
  onRequestDelete,
  onToggleMenu,
  onOpenMenu,
  onCloseMenu,
}: NotificationCardProps) {
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const menuPresence = usePresence(menuOpen, 120);

  useEffect(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    },
    [],
  );

  const isUnread = notification.is_read === 0;
  const unreadReceived = isUnread && scope === 'received';
  const counterpart = `Para ${notification.recipient_name}`;

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  const startLongPress = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' || event.button !== 0) return;
    clearLongPress();
    suppressClickRef.current = false;
    longPressStartRef.current = { x: event.clientX, y: event.clientY };
    const target = event.currentTarget;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressStartRef.current = null;
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 600);
      if (typeof navigator.vibrate === 'function') navigator.vibrate(10);
      onOpenMenu(target.getBoundingClientRect(), notification);
    }, 500);
  };

  const handleLongPressMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = longPressStartRef.current;
    if (!start) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
      clearLongPress();
    }
  };

  const handleSummaryContextMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    clearLongPress();
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 600);
    if (!menuOpen) {
      onOpenMenu(event.currentTarget.getBoundingClientRect(), notification);
    }
  };

  const handleSummaryClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onToggle(notification);
  };

  return (
    <li
      id={`notification-card-${notification.id}`}
      className={`relative rounded-lg border bg-surface transition-colors hover:bg-surface-raised ${
        isExpanded ? 'border-line-emphasis shadow-sm' : ''
      } ${unreadReceived ? 'border-success-border' : 'border-line'}`}
    >
      <button
        type="button"
        onClick={handleSummaryClick}
        onPointerDown={startLongPress}
        onPointerMove={handleLongPressMove}
        onPointerUp={clearLongPress}
        onPointerCancel={clearLongPress}
        onPointerLeave={clearLongPress}
        onContextMenu={handleSummaryContextMenu}
        aria-expanded={isExpanded}
        aria-label={`${isExpanded ? 'Contraer' : 'Abrir'} notificación: ${notification.title}${unreadReceived ? ', sin leer' : ''}`}
        className="group flex w-full min-w-0 select-none items-start gap-2.5 rounded-md p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-raised/50 [-webkit-touch-callout:none] sm:gap-3 sm:p-4"
      >
        {scope === 'received' ? (
          <div
            className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted sm:h-9 sm:w-9"
            title={unreadReceived ? 'Sin leer' : 'Leída'}
          >
            {unreadReceived && (
              <span
                aria-label="Sin leer"
                className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-surface bg-[#3F5E4D]"
              />
            )}
            <BellRinging className="h-4 w-4" weight="regular" />
          </div>
        ) : (
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted sm:h-9 sm:w-9">
            <PaperPlaneTilt className="h-4 w-4" weight="regular" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h2
            className={`min-w-0 break-words text-sm leading-snug text-ink ${
              isExpanded ? 'pr-7' : ''
            } ${unreadReceived ? 'font-semibold' : 'font-normal'}`}
          >
            {notification.title}
          </h2>
          <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-ink-muted sm:text-xs">
            <span className="min-w-0 flex-1 truncate">
              {scope === 'sent' ? counterpart : `De ${notification.sender_name}`}
            </span>
            <span aria-hidden="true" className="shrink-0 text-ink-faint">
              ·
            </span>
            <span className="shrink-0 tabular-nums">
              {formatNotificationCardDate(notification.scheduled_at, groupKey)}
            </span>
            <CaretDown
              aria-hidden="true"
              className={`ml-auto h-4 w-4 shrink-0 text-ink-faint transition-[transform,color] duration-150 group-hover:text-ink-soft ${
                isExpanded ? 'rotate-180' : ''
              }`}
              weight="regular"
            />
          </div>
        </div>
      </button>

      <DynamicCollapsible open={isExpanded}>
        <div className="px-3 pb-3 sm:px-4 sm:pb-4">
          <div className="ml-[42px] border-t border-line-soft pt-2 sm:ml-12">
            <p className="text-xs leading-relaxed text-ink-muted">
              Programada para el {formatNotificationDateTime(notification.scheduled_at)}
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              Enviado el {formatNotificationDateTime(notification.created_at)}
            </p>
            {notification.message && (
              <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                {notification.message}
              </p>
            )}
          </div>
        </div>
      </DynamicCollapsible>

      {isExpanded && (
        <div
          data-notification-menu
          className="absolute right-1.5 top-1.5 z-10 sm:right-2 sm:top-2"
        >
          <button
            type="button"
            ref={menuTriggerRef}
            aria-label="Acciones de notificación"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(event) => {
              event.stopPropagation();
              onToggleMenu(event.currentTarget, notification);
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 ${
              menuOpen
                ? 'bg-surface-muted text-ink'
                : 'text-ink-muted hover:bg-surface-muted hover:text-ink active:bg-surface-hover'
            }`}
          >
            <DotsThreeVertical aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      {menuPresence.mounted &&
        createPortal(
          <div
            data-notification-menu
            role="menu"
            aria-hidden={menuPresence.exiting || undefined}
            ref={(element) => { element?.toggleAttribute('inert', menuPresence.exiting); }}
            style={{ top: menuPosition.top, right: menuPosition.right }}
            className={`fixed z-50 rounded-md border border-line bg-surface p-1 shadow-lg ${
              menuPresence.exiting
                ? 'popover-exit'
                : 'popover-enter'
            }`}
          >
            {isOwnNotification && (
              <button
                type="button"
                role="menuitem"
                autoFocus
                onClick={() => {
                  menuTriggerRef.current?.focus();
                  onCloseMenu();
                  onOpenEdit(notification);
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 active:bg-surface-muted sm:text-xs"
              >
                <Pencil aria-hidden="true" className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                Editar
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              autoFocus={!isOwnNotification}
              onClick={() => {
                menuTriggerRef.current?.focus();
                onRequestDelete(notification);
              }}
              className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left text-xs text-danger-text transition-colors hover:bg-danger-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30 active:bg-danger-tint-strong sm:text-xs ${
                isOwnNotification ? 'mt-1 border-t border-line-soft' : ''
              }`}
            >
              <Trash aria-hidden="true" className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              Eliminar
            </button>
          </div>,
          document.body,
        )}
    </li>
  );
}
