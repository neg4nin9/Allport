import { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlassIcon as MagnifyingGlass, BellSimpleIcon as BellSimple, TrayIcon as Tray, PaperPlaneTiltIcon as PaperPlaneTilt, WarningCircleIcon as WarningCircle, WarningIcon as Warning, UsersThreeIcon as UsersThree, CaretLeftIcon as CaretLeft, CaretDownIcon as CaretDown, XIcon as X } from '@phosphor-icons/react';
import { useAuth } from '../../contexts/AuthContext';
import { notificationService } from '../../services/notification.service';
import { notifyNotificationsChanged, useNotifications } from '../../hooks/useNotifications';
import {
  formatNotificationDateTime,
  isNotificationUpcoming,
  notificationDayOffset,
  type NotificationCardGroup,
} from '../../utils/notifications';
import NotificationModal from '../../components/notifications/NotificationModal';
import NotificationCard from '../../components/notifications/NotificationCard';
import UserContactsPanel from '../../components/contacts/UserContactsPanel';
import Toast from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import { usePageMeta } from '../../hooks/usePageMeta';
import type { Notification } from '../../types/notification';
import { LoadingSpinner, Skeleton } from '../../components/ui/Loading';

type NotificationTab = 'received' | 'sent';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false,
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const handleChange = () => setMatches(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
}

function readableError(err: unknown, fallback: string): string {
  const message = (err as { message?: string } | null)?.message;
  return message && message.trim() !== '' ? message : fallback;
}

function NotificationsSkeleton() {
  return (
    <div className="space-y-2 sm:space-y-3" role="status" aria-label="Cargando notificaciones">
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="space-y-2.5 rounded-lg border border-line bg-surface p-3 sm:space-y-3 sm:p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-md sm:h-9 sm:w-9" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton tone="muted" className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton tone="muted" className="h-3 w-full" />
        </div>
      ))}
    </div>
  );
}

interface DeleteNotificationDialogProps {
  notification: Notification;
  deleting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteNotificationDialog({
  notification,
  deleting,
  error,
  onConfirm,
  onCancel,
}: DeleteNotificationDialogProps) {
  return (
    <Modal
      open
      onClose={onCancel}
      titleId="delete-notification-title"
      title="¿Eliminar notificación?"
      role="alertdialog"
      accent="danger"
      icon={<Warning className="h-4 w-4" weight="regular" />}
      iconClassName="text-danger-text"
      maxWidth="max-w-md"
      closeDisabled={deleting}
      mobileSheet
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="secondary-action min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:w-auto"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="danger-action min-h-11 w-full disabled:cursor-not-allowed sm:min-h-10 sm:w-auto"
          >
            {deleting && <LoadingSpinner size="sm" className="text-current" />}
            Sí, eliminar notificación
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        Estás a punto de eliminar{' '}
        <strong className="font-semibold text-ink">{notification.title}</strong>. Esta acción
        no se puede deshacer y desaparecerá de la agenda de los participantes.
      </p>
      <div className="mt-3 rounded-md border-l-2 border-l-line-emphasis bg-surface-raised px-3 py-2">
        <p className="font-mono text-[11px] tabular-nums text-ink-muted">
          {formatNotificationDateTime(notification.scheduled_at)}
        </p>
      </div>
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-danger-border bg-danger-tint px-3 py-2 text-xs text-danger-text"
        >
          {error}
        </div>
      )}
    </Modal>
  );
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const {
    notifications: items,
    isLoading,
    error,
    refresh: loadNotifications,
    markAsRead: markNotificationAsRead,
    removeNotification,
  } = useNotifications({ type: 'notification', scope: 'all', limit: 200 });
  const isXl = useMediaQuery('(min-width: 1280px)');
  usePageMeta(
    'Notificaciones',
    'Programa avisos para ti o para el equipo y consulta los que has enviado.'
  );

  const [scope, setScope] = useState<NotificationTab>('received');
  const [mobileSection, setMobileSection] = useState<'notifications' | 'contacts'>('notifications');
  const [search, setSearch] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [notificationToEdit, setNotificationToEdit] = useState<Notification | null>(null);

  const [notificationToDelete, setNotificationToDelete] = useState<Notification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [overdueExpanded, setOverdueExpanded] = useState(false);
  const [markingIds, setMarkingIds] = useState<Set<number>>(() => new Set());
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, right: 0 });

  useEffect(() => {
    if (openMenuId === null) return;
    const close = () => setOpenMenuId(null);
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('[data-notification-menu]')) {
        close();
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [openMenuId]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error' | 'info'>('info');

  const received = useMemo(
    () => items.filter((item) => user && item.recipient_id === user.id),
    [items, user],
  );
  const sent = useMemo(
    () => items.filter((item) => user && item.sender_id === user.id),
    [items, user],
  );
  const activeItems = scope === 'received' ? received : sent;
  const unreadReceivedCount = received.filter((item) => item.is_read === 0).length;
  const hasSearchQuery = search.trim().length > 0;
  const showMobileSearch = mobileSearchOpen && activeItems.length > 0;
  const showContactsPanel = isXl || mobileSection === 'contacts';

  useEffect(() => {
    if (activeItems.length === 0 && (mobileSearchOpen || search)) {
      setMobileSearchOpen(false);
      setSearch('');
    }
  }, [activeItems.length, mobileSearchOpen, search]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const items = scope === 'received' ? received : sent;
    return query ? items.filter((item) =>
      [item.title, item.message, item.sender_name, item.recipient_name]
        .some((value) => value?.toLocaleLowerCase().includes(query))
    ) : items;
  }, [scope, received, sent, search]);
  const noSearchResults = hasSearchQuery && activeItems.length > 0 && visibleItems.length === 0;

  const notificationGroups = useMemo(() => {
    const buckets = new Map<NotificationCardGroup, Notification[]>();
    for (const notification of visibleItems) {
      const date = new Date(notification.scheduled_at);
      let key: NotificationCardGroup = 'invalid';
      if (!Number.isNaN(date.getTime())) {
        if (!isNotificationUpcoming(notification.scheduled_at)) key = 'overdue';
        else {
          const dayOffset = notificationDayOffset(notification.scheduled_at) ?? 0;
          if (dayOffset === 0) key = 'today';
          else if (dayOffset === 1) key = 'tomorrow';
          else if (dayOffset <= 7) key = 'week';
          else key = 'later';
        }
      }
      const bucket = buckets.get(key);
      if (bucket) bucket.push(notification);
      else buckets.set(key, [notification]);
    }

    const labels: Record<NotificationCardGroup, string> = {
      overdue: 'Vencidas',
      today: 'Hoy',
      tomorrow: 'Mañana',
      week: 'Esta semana',
      later: 'Más adelante',
      invalid: 'Sin fecha válida',
    };
    const order: NotificationCardGroup[] = [
      'today',
      'tomorrow',
      'week',
      'later',
      'invalid',
      'overdue',
    ];
    return order
      .filter((key) => buckets.has(key))
      .map((key) => ({
        key,
        label: labels[key],
        notifications: [...(buckets.get(key) ?? [])].sort((a, b) => {
          const aTime = new Date(a.scheduled_at).getTime();
          const bTime = new Date(b.scheduled_at).getTime();
          return aTime - bTime;
        }),
      }));
  }, [visibleItems]);

  const handleOpenCreate = () => {
    setNotificationToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (notification: Notification) => {
    setNotificationToEdit(notification);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setNotificationToEdit(null);
  };

  const handleSaved = (message: string) => {
    setToastVariant('success');
    setToastMessage(message);
  };

  const openMenuFromRect = (rect: DOMRect, notification: Notification) => {
    const menuHeight = notification.sender_id === user?.id ? 96 : 52;
    const opensUp = rect.bottom + menuHeight + 8 > window.innerHeight;
    setMenuPosition({
      top: opensUp ? Math.max(8, rect.top - menuHeight - 4) : rect.bottom + 4,
      right: Math.max(8, window.innerWidth - rect.right),
    });
    setOpenMenuId(notification.id);
  };

  const toggleMenu = (target: HTMLButtonElement, notification: Notification) => {
    if (openMenuId === notification.id) {
      setOpenMenuId(null);
      return;
    }
    openMenuFromRect(target.getBoundingClientRect(), notification);
  };

  const handleRequestDelete = (notification: Notification) => {
    setOpenMenuId(null);
    setDeleteError(null);
    setNotificationToDelete(notification);
  };

  const handleSelectScope = (next: NotificationTab) => {
    setScope(next);
    const nextItems = next === 'received' ? received : sent;
    if (nextItems.length === 0) {
      setMobileSearchOpen(false);
      setSearch('');
    }
  };

  const handleToggleMobileSearch = () => {
    if (mobileSearchOpen) {
      setMobileSearchOpen(false);
      setSearch('');
      return;
    }
    if (activeItems.length > 0) setMobileSearchOpen(true);
  };

  const toggleExpanded = async (notification: Notification) => {
    const id = notification.id;
    const opening = !expandedIds.has(id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

    if (opening) {
      window.setTimeout(() => {
        const card = document.getElementById(`notification-card-${id}`);
        if (!card) return;
        const rect = card.getBoundingClientRect();
        if (rect.bottom > window.innerHeight - 88) {
          card.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'auto'
              : 'smooth',
            block: 'nearest',
          });
        }
      }, 80);
    }

    if (!opening || scope !== 'received' || notification.is_read !== 0 || markingIds.has(id)) return;
    setMarkingIds((prev) => new Set(prev).add(id));
    try {
      await markNotificationAsRead(id);
    } catch (err) {
      setToastVariant('error');
      setToastMessage(readableError(err, 'No se pudo marcar la notificación como leída.'));
    } finally {
      setMarkingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!notificationToDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await notificationService.remove(notificationToDelete.id);
      removeNotification(notificationToDelete.id);
      setNotificationToDelete(null);
      setToastVariant('success');
      setToastMessage('Notificación eliminada correctamente.');
      notifyNotificationsChanged();
    } catch (err) {
      setDeleteError(readableError(err, 'No se pudo eliminar la notificación.'));
    } finally {
      setDeleting(false);
    }
  };

  const tabClass = (active: boolean) =>
    `inline-flex min-h-9 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-2 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 sm:px-3 sm:text-sm ${
      active
        ? 'bg-surface text-ink shadow-sm ring-1 ring-line/70'
        : 'text-ink-muted hover:bg-surface/70 hover:text-ink'
    }`;

  return (
    <div className={`space-y-3 md:space-y-6 ${mobileSection === 'notifications' ? 'pb-20 sm:pb-0' : ''}`}>
      {toastMessage && (
        <Toast
          message={toastMessage}
          variant={toastVariant}
          onClose={() => setToastMessage(null)}
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title min-w-0 truncate">Notificaciones</h1>
        <button
          type="button"
          onClick={() => setMobileSection((current) => (current === 'contacts' ? 'notifications' : 'contacts'))}
          aria-label={mobileSection === 'contacts' ? 'Volver a notificaciones' : 'Ver contactos'}
          title={mobileSection === 'contacts' ? 'Volver a notificaciones' : 'Contactos'}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink-soft transition-colors hover:border-line-emphasis hover:bg-surface-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 active:bg-surface-muted xl:hidden"
        >
          {mobileSection === 'contacts' ? (
            <CaretLeft aria-hidden="true" className="h-4 w-4" weight="regular" />
          ) : (
            <UsersThree aria-hidden="true" className="h-4 w-4" weight="regular" />
          )}
          {mobileSection === 'contacts' ? 'Volver' : 'Contactos'}
        </button>
      </div>

      <div className="grid gap-3 md:gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <section
          id="notifications-panel"
          aria-label="Panel de notificaciones"
          className={`${mobileSection === 'notifications' ? '' : 'hidden xl:block'} panel min-w-0 space-y-3 p-3 sm:space-y-4 sm:p-5`}
        >
          <div className="space-y-2 border-b border-line pb-3">
            <div className="flex items-center gap-2 sm:flex-wrap">
              <div
                className="grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-lg border border-line bg-surface-muted p-1 sm:inline-flex sm:min-h-11 sm:w-auto sm:flex-none sm:items-center"
                role="tablist"
                aria-label="Bandejas de notificaciones"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === 'received'}
                  onClick={() => handleSelectScope('received')}
                  className={tabClass(scope === 'received')}
                >
                  <Tray className="hidden h-4 w-4 sm:block" weight="regular" />
                  Recibidas
                  {unreadReceivedCount > 0 && (
                    <span
                      title={`${unreadReceivedCount} sin leer`}
                      className="inline-flex min-w-5 items-center justify-center rounded-full bg-success-tint px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-success-text"
                    >
                      {unreadReceivedCount}
                      <span className="sr-only"> sin leer</span>
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === 'sent'}
                  onClick={() => handleSelectScope('sent')}
                  className={tabClass(scope === 'sent')}
                >
                  <PaperPlaneTilt className="hidden h-4 w-4 sm:block" weight="regular" />
                  Enviadas
                </button>
              </div>
              <button
                type="button"
                onClick={handleToggleMobileSearch}
                disabled={!showMobileSearch && activeItems.length === 0}
                aria-label={showMobileSearch ? 'Cerrar búsqueda de notificaciones' : 'Buscar notificaciones'}
                aria-expanded={showMobileSearch}
                aria-controls="notifications-mobile-search"
                title={
                  showMobileSearch
                    ? 'Cerrar búsqueda'
                    : activeItems.length > 0
                      ? 'Buscar notificaciones'
                      : 'No hay notificaciones para buscar'
                }
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 disabled:cursor-not-allowed disabled:opacity-50 sm:hidden ${
                  showMobileSearch
                    ? 'border-brand-border bg-surface-raised text-brand-text'
                    : 'border-line bg-surface text-ink-muted hover:border-line-emphasis hover:bg-surface-raised hover:text-ink'
                }`}
              >
                {showMobileSearch ? (
                  <X aria-hidden="true" className="h-4 w-4" weight="regular" />
                ) : (
                  <MagnifyingGlass aria-hidden="true" className="h-4 w-4" weight="regular" />
                )}
              </button>
              <div className="relative hidden sm:block sm:min-w-48 sm:flex-1">
                <MagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  autoComplete="off"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar notificaciones"
                  aria-label="Buscar notificaciones"
                  className="form-input min-h-10 pl-9 pr-10 text-base [&::-webkit-search-cancel-button]:appearance-none sm:text-sm"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Limpiar búsqueda"
                    title="Limpiar búsqueda"
                    className="absolute right-1 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                  >
                    <X aria-hidden="true" className="h-4 w-4" weight="regular" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleOpenCreate}
                aria-label="Nueva notificación"
                title="Nueva notificación"
                className="ml-auto hidden h-10 w-10 items-center justify-center rounded-full border border-brand-border bg-[#3F5E4D] text-white transition-colors hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/50 sm:inline-flex"
              >
                <BellSimple aria-hidden="true" className="h-5 w-5" weight="regular" />
              </button>
            </div>
            {showMobileSearch && (
              <div id="notifications-mobile-search" className="relative sm:hidden">
                <MagnifyingGlass aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  autoComplete="off"
                  autoFocus
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={scope === 'received' ? 'Buscar en recibidas' : 'Buscar en enviadas'}
                  aria-label={
                    scope === 'received'
                      ? 'Buscar en notificaciones recibidas'
                      : 'Buscar en notificaciones enviadas'
                  }
                  className="form-input min-h-11 pl-9 pr-10 text-base [&::-webkit-search-cancel-button]:appearance-none sm:text-sm"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Limpiar búsqueda"
                    title="Limpiar búsqueda"
                    className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                  >
                    <X aria-hidden="true" className="h-4 w-4" weight="regular" />
                  </button>
                )}
              </div>
            )}
          </div>

          {isLoading ? (
            <NotificationsSkeleton />
          ) : error ? (
            <div className="rounded-lg border border-danger-border bg-surface p-8 text-center">
              <WarningCircle className="mx-auto mb-2 h-8 w-8 text-danger-text" weight="regular" />
              <h3 className="text-base font-semibold text-ink">Error al cargar notificaciones</h3>
              <p className="mt-1 text-sm text-danger-text">{error}</p>
              <button
                type="button"
                onClick={() => void loadNotifications()}
                className="mt-4 inline-flex items-center gap-2 rounded-md border border-danger-border bg-danger-tint px-4 py-2 text-xs font-medium text-danger-text transition-colors hover:border-danger-solid-border/40 hover:bg-danger-tint-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/40 active:bg-danger-tint-strong"
              >
                Reintentar
              </button>
            </div>
          ) : visibleItems.length === 0 ? (
            noSearchResults ? (
              <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-6 text-center sm:p-10">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface-muted text-ink-muted">
                  <MagnifyingGlass className="h-5 w-5" weight="regular" />
                </div>
                <h3 className="text-sm font-semibold text-ink sm:text-base">
                  Sin resultados para «{search.trim()}»
                </h3>
                <p className="mx-auto mt-1 max-w-xs text-xs text-ink-muted sm:text-sm">
                  Prueba con otro término o limpia la búsqueda.
                </p>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="secondary-action mt-4 min-h-10"
                >
                  Limpiar búsqueda
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-6 text-center sm:p-12">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text sm:mb-4 sm:h-12 sm:w-12">
                  {scope === 'received' ? (
                    <Tray className="h-5 w-5 sm:h-6 sm:w-6" weight="regular" />
                  ) : (
                    <PaperPlaneTilt className="h-5 w-5 sm:h-6 sm:w-6" weight="regular" />
                  )}
                </div>
                <h3 className="text-base font-semibold text-ink">
                  {scope === 'received'
                    ? 'No tienes notificaciones recibidas'
                    : 'Aún no has enviado notificaciones'}
                </h3>
                <p className="mx-auto mt-1 max-w-xs text-sm text-ink-muted sm:max-w-sm">
                  {scope === 'received'
                    ? 'Cuando alguien del equipo programe un aviso para ti, aparecerá aquí y en la campana.'
                    : 'Crea una notificación para ti o para un compañero del equipo clínico.'}
                </p>
                {scope === 'sent' && (
                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="primary-action mt-4 min-h-10"
                  >
                    <BellSimple className="h-4 w-4" weight="regular" />
                    Crear notificación
                  </button>
                )}
              </div>
            )
          ) : (
            <div className="space-y-3 md:space-y-6">
              {notificationGroups.map((group) => (
                <section key={group.key} aria-labelledby={`notification-group-${group.key}`}>
                  <div className="mb-1.5 flex items-center justify-between sm:mb-2">
                    {group.key === 'overdue' ? (
                      <button
                        type="button"
                        aria-expanded={overdueExpanded || hasSearchQuery}
                        aria-controls="overdue-notifications"
                        onClick={() => setOverdueExpanded((expanded) => !expanded)}
                        disabled={hasSearchQuery}
                        className="flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface-muted px-3 py-2 text-left text-xs font-semibold text-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                      >
                        <span id="notification-group-overdue">{group.label} ({group.notifications.length})</span>
                        <CaretDown aria-hidden="true" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${overdueExpanded || hasSearchQuery ? 'rotate-180' : ''}`} />
                      </button>
                    ) : (
                      <h2
                        id={`notification-group-${group.key}`}
                        className="text-xs font-semibold text-ink-soft"
                      >
                        {group.label}
                      </h2>
                    )}
                  </div>
                  <ul
                    id={group.key === 'overdue' ? 'overdue-notifications' : undefined}
                    hidden={group.key === 'overdue' && !overdueExpanded && !hasSearchQuery}
                    className="space-y-1.5"
                  >
                    {group.notifications.map((notification) => (
                      <NotificationCard
                        key={notification.id}
                        notification={notification}
                        scope={scope}
                        groupKey={group.key}
                        isExpanded={expandedIds.has(notification.id)}
                        isOwnNotification={notification.sender_id === user?.id}
                        menuOpen={openMenuId === notification.id}
                        menuPosition={menuPosition}
                        onToggle={(item) => void toggleExpanded(item)}
                        onOpenEdit={handleOpenEdit}
                        onRequestDelete={handleRequestDelete}
                        onToggleMenu={toggleMenu}
                        onOpenMenu={openMenuFromRect}
                        onCloseMenu={() => setOpenMenuId(null)}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>

        <aside
          id="contacts-panel"
          aria-label="Contactos"
          className={`${mobileSection === 'contacts' ? '' : 'hidden xl:block'} min-w-0 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto`}
        >
          {showContactsPanel && <UserContactsPanel />}
        </aside>
      </div>

      <NotificationModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSaved={handleSaved}
        notificationToEdit={notificationToEdit}
        defaultRecipientId={user?.id ?? null}
      />
      {mobileSection === 'notifications' && (
        <button
          type="button"
          onClick={handleOpenCreate}
          aria-label="Nueva notificación"
          data-toast-action
          title="Nueva notificación"
          className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full border border-brand-border bg-[#3F5E4D] text-white shadow-lg transition-colors duration-200 hover:bg-[#35503F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/50 motion-reduce:transition-none sm:hidden"
        >
          <BellSimple className="h-6 w-6" weight="regular" />
        </button>
      )}
      {notificationToDelete && (
        <DeleteNotificationDialog
          notification={notificationToDelete}
          deleting={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            setNotificationToDelete(null);
            setDeleteError(null);
          }}
        />
      )}
    </div>
  );
}
