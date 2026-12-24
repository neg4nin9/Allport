import type { Notification } from '../types/notification';
import { formatDate, formatDateTime, formatTime, parseDateValue } from './dateFormat';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export type NotificationGroupKey = 'today' | 'tomorrow' | 'week' | 'later' | 'invalid';
export type NotificationCardGroup = NotificationGroupKey | 'overdue';

export interface NotificationGroup {
  key: NotificationGroupKey;
  label: string;
  notifications: Notification[];
}

const GROUP_LABELS: Record<NotificationGroupKey, string> = {
  today: 'Hoy',
  tomorrow: 'Mañana',
  week: 'Esta semana',
  later: 'Más adelante',
  invalid: 'Sin fecha válida',
};

/** Fecha y hora completas para el detalle de una notificación. */
export function formatNotificationDateTime(value: string): string {
  return (
    formatDateTime(value, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }) || 'Fecha inválida'
  );
}

/** Fecha compacta de la tarjeta: solo hora para hoy/mañana y día/mes para el resto. */
export function formatNotificationCardDate(
  value: string,
  groupKey: NotificationCardGroup,
): string {
  const parsed = parseDateValue(value);
  if (!parsed) return 'Fecha inválida';

  const time = formatTime(parsed);
  if (groupKey === 'today' || groupKey === 'tomorrow') {
    return time || 'Fecha inválida';
  }

  const includeYear = parsed.getFullYear() !== new Date().getFullYear();
  const dateOptions: Intl.DateTimeFormatOptions = includeYear
    ? { day: 'numeric', month: 'short', year: 'numeric' }
    : { day: 'numeric', month: 'short' };
  const date = formatDate(parsed, dateOptions);
  return time ? `${date} · ${time}` : date;
}

function parseDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Diferencia en días de calendario local (0 = hoy, 1 = mañana, -1 = ayer). */
export function notificationDayOffset(scheduledAt: string, now: Date = new Date()): number | null {
  const date = parseDate(scheduledAt);
  if (!date) return null;
  return Math.round((startOfLocalDay(date) - startOfLocalDay(now)) / DAY_MS);
}

function plural(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

/**
 * Etiqueta legible de cuánto falta (o cuánto pasó) para la fecha del notificación.
 * Prioriza unidades naturales: minutos, horas, días, semanas y meses.
 */
export function formatNotificationDistance(scheduledAt: string, now: Date = new Date()): string {
  const date = parseDate(scheduledAt);
  if (!date) return 'Fecha inválida';

  const diff = date.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const dayOffset = notificationDayOffset(scheduledAt, now) ?? 0;

  if (abs < MINUTE_MS) return 'Ahora';

  if (diff < 0) {
    if (abs < HOUR_MS) return `Hace ${Math.round(abs / MINUTE_MS)} min`;
    if (dayOffset === 0) return `Hace ${Math.round(abs / HOUR_MS)} h`;
    if (dayOffset === -1) return 'Ayer';
    if (abs < 30 * DAY_MS) return `Hace ${plural(Math.abs(dayOffset), 'día', 'días')}`;
    if (abs < 365 * DAY_MS) {
      return `Hace ${plural(Math.round(abs / (30 * DAY_MS)), 'mes', 'meses')}`;
    }
    return `Hace ${plural(Math.round(abs / (365 * DAY_MS)), 'año', 'años')}`;
  }

  if (diff < HOUR_MS) return `En ${Math.max(1, Math.round(diff / MINUTE_MS))} min`;
  if (dayOffset === 0) return `En ${Math.round(diff / HOUR_MS)} h`;
  if (dayOffset === 1) return 'Mañana';
  if (dayOffset < 7) return `En ${plural(dayOffset, 'día', 'días')}`;
  if (dayOffset < 30) return `En ${plural(Math.round(dayOffset / 7), 'semana', 'semanas')}`;
  if (dayOffset < 365) return `En ${plural(Math.round(dayOffset / 30), 'mes', 'meses')}`;
  return `En ${plural(Math.round(dayOffset / 365), 'año', 'años')}`;
}

/** Un notificación sigue pendiente cuando su fecha aún no ha pasado. */
export function isNotificationUpcoming(scheduledAt: string, now: Date = new Date()): boolean {
  const date = parseDate(scheduledAt);
  return date !== null && date.getTime() >= now.getTime();
}

function groupKeyFor(scheduledAt: string, now: Date): NotificationGroupKey {
  const dayOffset = notificationDayOffset(scheduledAt, now) ?? 0;
  if (dayOffset <= 0) return 'today';
  if (dayOffset === 1) return 'tomorrow';
  if (dayOffset <= 7) return 'week';
  return 'later';
}

const GROUP_ORDER: NotificationGroupKey[] = [
  'today',
  'tomorrow',
  'week',
  'later',
  'invalid',
];

/**
 * Agrupa los notificaciones pendientes por cercanía a su fecha y los ordena
 * cronológicamente. Las vencidas se omiten y los grupos vacíos no se muestran.
 */
export function groupNotifications(
  notifications: Notification[],
  now: Date = new Date(),
): NotificationGroup[] {
  const buckets = new Map<NotificationGroupKey, Notification[]>();

  for (const notification of notifications) {
    if (!isNotificationUpcoming(notification.scheduled_at, now)) continue;
    const key = groupKeyFor(notification.scheduled_at, now);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(notification);
    else buckets.set(key, [notification]);
  }

  return GROUP_ORDER.filter((key) => buckets.has(key)).map((key) => {
    const items = [...(buckets.get(key) ?? [])];
    items.sort((a, b) => {
      const aTime = parseDate(a.scheduled_at)?.getTime() ?? 0;
      const bTime = parseDate(b.scheduled_at)?.getTime() ?? 0;
      return aTime - bTime;
    });
    return { key, label: GROUP_LABELS[key], notifications: items };
  });
}
