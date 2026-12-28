import type { SeriesConflict } from '../../types/appointment';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateToInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatTimeToInput(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatConflictLabel(conflict: SeriesConflict): string {
  const [y, m, d] = conflict.date.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  const dateLabel = !isNaN(dateObj.getTime())
    ? dateObj.toLocaleDateString('es-MX', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : conflict.date;
  const start = new Date(conflict.start_datetime);
  const end = new Date(conflict.end_datetime);
  const timeRange =
    !isNaN(start.getTime()) && !isNaN(end.getTime())
      ? `${formatTimeToInput(start)}–${formatTimeToInput(end)}`
      : '';
  return timeRange ? `${dateLabel} · ${timeRange}` : dateLabel;
}
