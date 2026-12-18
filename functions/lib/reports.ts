import type { Database, SqlValue } from './db';
import { patientAccessCondition, type ClinicalScope } from './patients';
import { isoToClinicDateAndTime, startOfRangeIso, endOfRangeIso } from './time';
import { clinicToday } from './time';

export interface ReportFilters {
  from: string;
  to: string;
  therapistId?: number;
  timeZone?: string;
}

function patientWhere(scope: ClinicalScope, therapistId?: number) {
  const access = patientAccessCondition(scope);
  return {
    sql: `${access.sql}${therapistId === undefined ? '' : ' AND p.therapist_id = ?'}`,
    params: therapistId === undefined ? access.params : [...access.params, therapistId],
  };
}

export async function attendanceSummary(
  db: Database,
  scope: ClinicalScope,
  filters: ReportFilters,
) {
  const access = patientWhere(scope, filters.therapistId);
  const row = await db.first<Record<string, number>>(
    `SELECT COUNT(*) AS scheduled,
            SUM(CASE WHEN a.status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN a.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
            SUM(CASE WHEN a.status = 'no_show' THEN 1 ELSE 0 END) AS no_show
     FROM appointments a JOIN patients p ON p.id = a.patient_id
     WHERE ${access.sql} AND a.start_datetime >= ? AND a.start_datetime <= ?`,
    [...access.params, startOfRangeIso(filters.from, filters.timeZone ?? 'UTC'), endOfRangeIso(filters.to, filters.timeZone ?? 'UTC')],
  );
  const scheduled = Number(row?.scheduled ?? 0);
  const completed = Number(row?.completed ?? 0);
  const cancelled = Number(row?.cancelled ?? 0);
  const noShow = Number(row?.no_show ?? 0);
  const denominator = completed + cancelled + noShow;
  return {
    scheduled, completed, cancelled, no_show: noShow,
    attendance_rate: denominator ? completed / denominator : 0,
  };
}

export async function attendanceTimeline(
  db: Database,
  scope: ClinicalScope,
  filters: ReportFilters,
  groupBy: 'week' | 'month',
) {
  const access = patientWhere(scope, filters.therapistId);
  const rows = await db.all<{ start_datetime: string; status: string }>(
    `SELECT a.start_datetime, a.status FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE ${access.sql} AND a.start_datetime >= ? AND a.start_datetime <= ?
     ORDER BY a.start_datetime ASC`,
    [...access.params, startOfRangeIso(filters.from, filters.timeZone ?? 'UTC'), endOfRangeIso(filters.to, filters.timeZone ?? 'UTC')],
  );
  const buckets = new Map<string, { period: string; scheduled: number; completed: number; cancelled: number; no_show: number }>();
  const timeZone = filters.timeZone ?? 'UTC';
  for (const row of rows) {
    const date = isoToClinicDateAndTime(row.start_datetime, timeZone).date;
    const period = groupBy === 'month'
      ? date.slice(0, 7)
      : (() => {
          const parsed = new Date(`${date}T00:00:00Z`);
          const day = (parsed.getUTCDay() + 6) % 7;
          parsed.setUTCDate(parsed.getUTCDate() - day);
          return parsed.toISOString().slice(0, 10);
        })();
    const bucket = buckets.get(period) ?? { period, scheduled: 0, completed: 0, cancelled: 0, no_show: 0 };
    bucket.scheduled++;
    if (row.status === 'completed') bucket.completed++;
    if (row.status === 'cancelled') bucket.cancelled++;
    if (row.status === 'no_show') bucket.no_show++;
    buckets.set(period, bucket);
  }

  const cursor = new Date(`${filters.from}T00:00:00Z`);
  const rangeEnd = new Date(`${filters.to}T00:00:00Z`);
  if (groupBy === 'month') cursor.setUTCDate(1);
  else cursor.setUTCDate(cursor.getUTCDate() - ((cursor.getUTCDay() + 6) % 7));
  while (cursor <= rangeEnd) {
    const period = groupBy === 'month' ? cursor.toISOString().slice(0, 7) : cursor.toISOString().slice(0, 10);
    if (!buckets.has(period)) {
      buckets.set(period, { period, scheduled: 0, completed: 0, cancelled: 0, no_show: 0 });
    }
    if (groupBy === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return [...buckets.values()].sort((left, right) => left.period.localeCompare(right.period));
}

export async function goalsSummary(db: Database, scope: ClinicalScope, therapistId?: number) {
  const access = patientWhere(scope, therapistId);
  const rows = await db.all<{ status: string; count: number }>(
    `SELECT g.status, COUNT(*) AS count FROM therapeutic_goals g
     JOIN patients p ON p.id = g.patient_id WHERE ${access.sql} GROUP BY g.status`,
    access.params,
  );
  return Object.fromEntries(['pending', 'in_progress', 'achieved'].map((status) => [
    status, Number(rows.find((row) => row.status === status)?.count ?? 0),
  ]));
}

export async function adherencePatients(
  db: Database,
  scope: ClinicalScope,
  therapistId?: number,
  timeZone = 'UTC',
) {
  const access = patientWhere(scope, therapistId);
  const params: SqlValue[] = [...access.params];
  const scopeSql = access.sql;
  const today = clinicToday(timeZone);
  return db.all<{
    id: number; first_name: string; last_name: string; therapist_id: number;
    session_frequency_weeks: number | null; last_session: string | null;
  }>(
    `SELECT p.id, p.first_name, p.last_name, p.therapist_id,
            p.session_frequency_weeks,
            (SELECT MAX(s.session_date) FROM sessions s WHERE s.patient_id = p.id) AS last_session
     FROM patients p WHERE p.status = 'active' AND ${scopeSql}
       AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = p.id
         AND a.status IN ('pending', 'confirmed') AND a.start_datetime > ?)
     ORDER BY last_session ASC, p.last_name ASC, p.first_name ASC`,
    [...params, startOfRangeIso(today, timeZone)],
  );
}

export async function therapistWorkload(db: Database, filters: ReportFilters) {
  const rangeStart = startOfRangeIso(filters.from, filters.timeZone ?? 'UTC');
  const rangeEnd = endOfRangeIso(filters.to, filters.timeZone ?? 'UTC');
  return db.all<{
    therapist_id: number; therapist_name: string; completed_appointments: number;
    soap_sessions: number; active_patients: number;
  }>(
    `SELECT u.id AS therapist_id, u.full_name AS therapist_name,
       (SELECT COUNT(*) FROM appointments a JOIN patients p ON p.id = a.patient_id
        WHERE p.therapist_id = u.id AND a.status = 'completed'
          AND a.start_datetime >= ? AND a.start_datetime <= ?) AS completed_appointments,
       (SELECT COUNT(*) FROM sessions s JOIN patients p ON p.id = s.patient_id
        WHERE p.therapist_id = u.id AND (
          (s.session_date >= ? AND s.session_date <= ?)
          OR (length(s.session_date) = 10 AND s.session_date >= ? AND s.session_date <= ?)
        )) AS soap_sessions,
       (SELECT COUNT(*) FROM patients p WHERE p.therapist_id = u.id AND p.status = 'active') AS active_patients
     FROM users u WHERE u.role = 'therapist' AND u.is_active = 1 ORDER BY u.full_name`,
    [rangeStart, rangeEnd, rangeStart, rangeEnd, filters.from, filters.to],
  );
}

export function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}
