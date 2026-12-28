import {
  isNotificationUpcoming,
  notificationDayOffset,
  type NotificationCardGroup,
} from '../../utils/notifications';
import type { Notification } from '../../types/notification';

export function groupNotifications(visibleItems: Notification[]) {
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
}
