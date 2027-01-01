import { CaretDownIcon as CaretDown } from '@phosphor-icons/react';
import NotificationCard, { type NotificationCardProps } from '../../components/notifications/NotificationCard';
import { usePrefersReducedMotion, usePresence } from '../../hooks/usePresence';
import type { groupNotifications } from './notificationPageUtils';

interface NotificationGroupsProps {
  groups: ReturnType<typeof groupNotifications>;
  scope: NotificationCardProps['scope'];
  userId: number | undefined;
  expandedIds: Set<number>;
  overdueExpanded: boolean;
  hasSearchQuery: boolean;
  onToggleOverdue: () => void;
  openMenuId: number | null;
  menuPosition: NotificationCardProps['menuPosition'];
  onToggle: NotificationCardProps['onToggle'];
  onOpenEdit: NotificationCardProps['onOpenEdit'];
  onRequestDelete: NotificationCardProps['onRequestDelete'];
  onToggleMenu: NotificationCardProps['onToggleMenu'];
  onOpenMenu: NotificationCardProps['onOpenMenu'];
  onCloseMenu: NotificationCardProps['onCloseMenu'];
}

export default function NotificationGroups({
  groups, scope, userId, expandedIds, overdueExpanded, hasSearchQuery,
  onToggleOverdue, openMenuId, menuPosition, onToggle, onOpenEdit,
  onRequestDelete, onToggleMenu, onOpenMenu, onCloseMenu,
}: NotificationGroupsProps) {
  const overdueOpen = overdueExpanded || hasSearchQuery;
  const overduePresence = usePresence(overdueOpen, 260);
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <div className="space-y-3 md:space-y-6">
      {groups.map((group) => {
        const isOverdue = group.key === 'overdue';
        const notificationList = (
          <ul className="space-y-1.5">
            {group.notifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                scope={scope}
                groupKey={group.key}
                isExpanded={expandedIds.has(notification.id)}
                isOwnNotification={notification.sender_id === userId}
                menuOpen={openMenuId === notification.id}
                menuPosition={menuPosition}
                onToggle={onToggle}
                onOpenEdit={onOpenEdit}
                onRequestDelete={onRequestDelete}
                onToggleMenu={onToggleMenu}
                onOpenMenu={onOpenMenu}
                onCloseMenu={onCloseMenu}
              />
            ))}
          </ul>
        );

        return (
          <section key={group.key} aria-labelledby={`notification-group-${group.key}`}>
            <div className="mb-1.5 flex items-center justify-between sm:mb-2">
              {isOverdue ? (
                <button
                  type="button"
                  aria-expanded={overdueOpen}
                  aria-controls="overdue-notifications"
                  onClick={onToggleOverdue}
                  disabled={hasSearchQuery}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface-muted px-3 py-2 text-left text-xs font-semibold text-ink-soft transition-colors duration-150 hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40 motion-reduce:transition-none disabled:hover:bg-surface-muted"
                >
                  <span id="notification-group-overdue">{group.label} ({group.notifications.length})</span>
                  <CaretDown aria-hidden="true" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${overdueOpen ? 'rotate-180' : ''}`} />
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
            {isOverdue ? (
              <div
                id="overdue-notifications"
                className="collapsible"
                data-open={overdueOpen && overduePresence.mounted}
                aria-hidden={!overdueOpen}
                {...(!overdueOpen ? { inert: '' } : {})}
                style={prefersReducedMotion ? { transitionDuration: '0ms' } : undefined}
              >
                {overduePresence.mounted && notificationList}
              </div>
            ) : (
              notificationList
            )}
          </section>
        );
      })}
    </div>
  );
}
