export interface Overview {
  attendance: {
    scheduled: number;
    completed: number;
    cancelled: number;
    no_show: number;
    attendance_rate: number;
  };
  goals: { pending: number; in_progress: number; achieved: number };
  workload: Array<{
    therapist_id: number;
    therapist_name: string;
    completed_appointments: number;
    soap_sessions: number;
    active_patients: number;
  }>;
}

export interface AdherencePatient {
  id: number;
  first_name: string;
  last_name: string;
  session_frequency_weeks: number | null;
  last_session: string | null;
}

export interface Therapist { id: number; full_name: string }

export interface AttendancePeriod {
  period: string;
  scheduled: number;
  completed: number;
  cancelled: number;
  no_show: number;
}

export type RangePreset = '30' | '90' | '365' | 'custom';
export type GroupBy = 'week' | 'month';

export const LOCALE = 'es-CR';
export const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function initialRange(days: number) {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  return { from: dateKey(start), to: dateKey(end) };
}

export function dateFromKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

export function formatDate(value: string | null, options: Intl.DateTimeFormatOptions = {
  day: 'numeric', month: 'short', year: 'numeric',
}) {
  if (!value) return '—';
  const date = dateFromKey(value.slice(0, 10));
  return date ? date.toLocaleDateString(LOCALE, options) : '—';
}

export function formatPeriod(value: string, groupBy: GroupBy) {
  if (groupBy === 'month') {
    return formatDate(`${value}-01`, { month: 'long', year: 'numeric' });
  }
  return `Semana del ${formatDate(value, { day: 'numeric', month: 'short' })}`;
}

export function wholeDaysBetween(from: string, to: string) {
  const first = dateFromKey(from);
  const last = dateFromKey(to);
  if (!first || !last) return null;
  const firstUtc = Date.UTC(first.getFullYear(), first.getMonth(), first.getDate());
  const lastUtc = Date.UTC(last.getFullYear(), last.getMonth(), last.getDate());
  return Math.floor((lastUtc - firstUtc) / 86_400_000);
}

export function percentage(part: number, total: number) {
  return total ? `${Math.round((part / total) * 100)}%` : '—';
}

export function statusForPatient(patient: AdherencePatient, today: string) {
  const daysSince = patient.last_session
    ? wholeDaysBetween(patient.last_session.slice(0, 10), today)
    : null;
  const cadenceDays = patient.session_frequency_weeks
    ? patient.session_frequency_weeks * 7
    : null;
  const overdue = daysSince !== null && cadenceDays !== null && daysSince > cadenceDays;

  if (!patient.last_session) {
    return {
      label: 'Sin sesión registrada',
      style: 'border-warning-border bg-warning-tint text-warning-text',
      priority: 0,
      overdue: false,
      daysSince,
    };
  }
  if (overdue) {
    return {
      label: 'Frecuencia superada',
      style: 'border-danger-border bg-danger-tint text-danger-text',
      priority: 1,
      overdue: true,
      daysSince,
    };
  }
  if (!patient.session_frequency_weeks) {
    return {
      label: 'Sin frecuencia definida',
      style: 'border-line bg-surface-raised text-ink-muted',
      priority: 2,
      overdue: false,
      daysSince,
    };
  }
  return {
    label: 'Sin cita próxima',
    style: 'border-brand-border/40 bg-success-tint text-brand-deep-text',
    priority: 3,
    overdue: false,
    daysSince,
  };
}

