/**
 * Citas y agenda (Fase 7).
 *
 * Concentra el acceso a la tabla `appointments` y las reglas del contrato
 * (`docs/api-contract.md`, secciones 2.2 y 7):
 *
 *   - leer/crear/editar: cualquier rol con alcance clínico sobre el paciente;
 *   - editar `therapist_id`: solo `admin` puede reasignarlo;
 *   - eliminar: responsable de la cita, responsable del paciente o `admin`;
 *   - solapamiento: para un mismo terapeuta, una cita activa no puede cruzar
 *     el intervalo `[start, end)` de otra cita activa; solo bloquean las
 *     citas cuyo paciente sigue en su agenda (responsable o compartido).
 *
 * El listado aplica la condición de acceso del paciente en SQL, de modo que
 * `total` ya viene filtrado y nunca se cuentan citas fuera de alcance.
 */

import type { Database, SqlStatement } from './db';
import type { AuthUser } from './auth';
import type { ClinicalScope, PatientRow } from './patients';
import { patientAccessCondition } from './patients';
import { findActiveTherapist } from './users';
import { conflict, forbidden, validationError } from './errors';
import {
  addDaysToDateOnly,
  addMonthsToDateOnly,
  isoToClinicDateAndTime,
  localDateTimeToIso,
} from './time';

export const DEFAULT_APPOINTMENT_COLOR = '#3B82F6';

/** `#RGB` o `#RRGGBB`, tal como exige el contrato. */
export const APPOINTMENT_COLOR_PATTERN = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

export const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Estados que bloquean el horario de un terapeuta. */
export const ACTIVE_APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  'pending',
  'confirmed',
  'completed',
];

export const SERIES_FREQUENCIES = ['weekly', 'biweekly', 'monthly'] as const;
export type SeriesFrequency = (typeof SERIES_FREQUENCIES)[number];

export const APPOINTMENT_SCOPES = ['single', 'following', 'series'] as const;
export type AppointmentScope = (typeof APPOINTMENT_SCOPES)[number];

export const SERIES_WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;
export type SeriesWeekday = (typeof SERIES_WEEKDAYS)[number];

export const DEFAULT_SERIES_MAX_OCCURRENCES = 26;
export const MAX_SERIES_OCCURRENCES = 52;
export const DEFAULT_SERIES_WINDOW_MONTHS = 6;

const WEEKDAY_BY_UTC_DAY: readonly SeriesWeekday[] = [
  'SU',
  'MO',
  'TU',
  'WE',
  'TH',
  'FR',
  'SA',
];

/** Forma pública de cita (contrato, sección 7). */
export interface AppointmentRow {
  id: number;
  patient_id: number;
  therapist_id: number | null;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  type_color: string;
  notes: string | null;
  series_id: number | null;
  occurrence_index: number | null;
  is_exception: number;
  created_at: string;
  patient_first_name: string;
  patient_last_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  therapist_name: string | null;
}

export interface AppointmentSeriesRow {
  id: number;
  patient_id: number;
  therapist_id: number | null;
  title: string;
  type_color: string;
  frequency: SeriesFrequency;
  interval_count: number;
  by_weekday: string | null;
  local_start_time: string;
  duration_minutes: number;
  timezone: string;
  starts_on: string;
  until_date: string | null;
  max_occurrences: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSeriesInput {
  patient_id: number;
  therapist_id: number | null;
  title: string;
  type_color?: string | null;
  frequency: SeriesFrequency;
  interval_count?: number;
  by_weekday?: string | null;
  local_start_time: string;
  duration_minutes: number;
  timezone: string;
  starts_on: string;
  until_date?: string | null;
  max_occurrences?: number | null;
  status?: AppointmentStatus;
  notes?: string | null;
  skip_conflicts?: boolean;
}

export interface GeneratedOccurrence {
  occurrence_index: number;
  local_date: string;
  start_datetime: string;
  end_datetime: string;
}

export interface SeriesConflict {
  occurrence_index: number;
  date: string;
  start_datetime: string;
  end_datetime: string;
  conflicting_appointment_id: number;
  conflicting_start: string;
  conflicting_end: string;
}

export interface CreateSeriesResult {
  series: AppointmentSeriesRow;
  appointments: AppointmentRow[];
  skipped_dates: string[];
}

export interface UpdateAppointmentPatch {
  patient_id?: number;
  therapist_id?: number | null;
  title?: string;
  start_datetime?: string;
  end_datetime?: string;
  status?: AppointmentStatus;
  type_color?: string | null;
  notes?: string | null;
}

export interface DeleteAppointmentResult {
  message: string;
  id: number;
  deleted_count: number;
}

export const APPOINTMENT_SELECT = `
  SELECT a.id, a.patient_id, a.therapist_id, a.title, a.start_datetime,
         a.end_datetime, a.status, a.type_color, a.notes,
         a.series_id, a.occurrence_index, a.is_exception, a.created_at,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         p.phone AS patient_phone,
         p.email AS patient_email,
         u.full_name AS therapist_name
  FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  LEFT JOIN users u ON u.id = a.therapist_id
`;

export interface AppointmentFilters {
  patientId?: number;
  therapistId?: number;
  status?: AppointmentStatus;
  /** Instante UTC ya normalizado; comparación inclusiva sobre el inicio. */
  startDate?: string;
  /** Instante UTC ya normalizado; comparación inclusiva sobre el inicio. */
  endDate?: string;
  limit: number;
  offset: number;
}

export interface AppointmentListResult {
  data: AppointmentRow[];
  total: number;
}

/** Listado filtrado por acceso al paciente, paciente, terapeuta, estado y fechas. */
export async function listAppointments(
  db: Database,
  scope: ClinicalScope,
  filters: AppointmentFilters,
): Promise<AppointmentListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const access = patientAccessCondition(scope);
  conditions.push(access.sql);
  params.push(...access.params);

  if (filters.patientId !== undefined) {
    conditions.push('a.patient_id = ?');
    params.push(filters.patientId);
  }
  if (filters.therapistId !== undefined) {
    conditions.push('a.therapist_id = ?');
    params.push(filters.therapistId);
  }
  if (filters.status !== undefined) {
    conditions.push('a.status = ?');
    params.push(filters.status);
  }
  if (filters.startDate !== undefined) {
    conditions.push('a.start_datetime >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate !== undefined) {
    conditions.push('a.start_datetime <= ?');
    params.push(filters.endDate);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     ${where}`,
    params,
  );
  const rows = await db.all<AppointmentRow>(
    `${APPOINTMENT_SELECT}
     ${where}
     ORDER BY a.start_datetime ASC, a.id ASC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findAppointmentById(
  db: Database,
  id: number,
): Promise<AppointmentRow | null> {
  return db.first<AppointmentRow>(`${APPOINTMENT_SELECT} WHERE a.id = ?`, [id]);
}

/**
 * Una cita solo bloquea la agenda de su terapeuta si el paciente sigue bajo
 * su responsabilidad o compartido con él: la misma condición de alcance del
 * listado, pero referida al terapeuta de la cita. Sin ella, las citas de
 * pacientes transferidos o con acceso revocado bloquearían horarios que el
 * terapeuta no puede ver en su calendario.
 */
const THERAPIST_AGENDA_SCOPE_SQL = `(
  p.therapist_id = a.therapist_id OR EXISTS (
    SELECT 1 FROM patient_shares s
    WHERE s.patient_id = p.id AND s.therapist_id = a.therapist_id
  )
)`;

/**
 * Primera cita activa del terapeuta que cruza el intervalo `[start, end)`.
 * La comparación `start < end_otra AND end > start_otra` implementa el
 * solapamiento semiabierto; las citas canceladas y las ausencias no bloquean.
 */
export async function findOverlappingAppointment(
  db: Database,
  input: {
    therapistId: number | null;
    start: string;
    end: string;
    status: AppointmentStatus;
    excludeId?: number;
  },
): Promise<{ id: number } | null> {
  if (input.therapistId === null) return null;
  if (!ACTIVE_APPOINTMENT_STATUSES.includes(input.status)) return null;

  const conditions = [
    'a.therapist_id = ?',
    "a.status NOT IN ('cancelled', 'no_show')",
    'a.start_datetime < ?',
    'a.end_datetime > ?',
    THERAPIST_AGENDA_SCOPE_SQL,
  ];
  const params: Array<string | number> = [input.therapistId, input.end, input.start];

  if (input.excludeId !== undefined) {
    conditions.push('a.id <> ?');
    params.push(input.excludeId);
  }

  return db.first<{ id: number }>(
    `SELECT a.id FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.start_datetime ASC, a.id ASC
     LIMIT 1`,
    params,
  );
}

/**
 * Lanza 409 si el horario resultante se cruza con otra cita activa del mismo
 * terapeuta. El `details` incluye `conflict_id`, como documenta el contrato.
 */
export async function assertNoAppointmentOverlap(
  db: Database,
  input: {
    therapistId: number | null;
    start: string;
    end: string;
    status: AppointmentStatus;
    excludeId?: number;
  },
): Promise<void> {
  const conflictRow = await findOverlappingAppointment(db, input);
  if (conflictRow) {
    throw conflict('El terapeuta ya tiene una cita en ese horario.', [
      { conflict_id: conflictRow.id },
    ]);
  }
}

/**
 * Autorización de borrado: responsable de la cita, responsable actual del
 * paciente o `admin`. La lectura y edición solo exigen acceso al paciente.
 */
export function canManageAppointment(
  user: AuthUser,
  appointment: AppointmentRow,
  patient: PatientRow,
): boolean {
  if (user.role === 'admin') return true;
  if (appointment.therapist_id !== null && appointment.therapist_id === user.id) return true;
  return patient.therapist_id === user.id;
}

/** Transiciones permitidas de estado: cualquiera a cualquiera. */
export const APPOINTMENT_STATUS_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  pending: ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'],
  confirmed: ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'],
  completed: ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'],
  cancelled: ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'],
  no_show: ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'],
};

export function canTransitionStatus(
  from: AppointmentStatus,
  to: AppointmentStatus,
): boolean {
  return APPOINTMENT_STATUS_TRANSITIONS[from].includes(to);
}

/**
 * Terapeuta de una cita o serie nueva: `admin` puede elegir (o dejar `null`),
 * `assistant` usa su tutor y `therapist` se asigna a sí mismo.
 */
export async function resolveCreateTherapist(
  db: Database,
  actor: AuthUser,
  requested: number | null | undefined,
  patient: PatientRow,
): Promise<number | null> {
  if (actor.role === 'admin') {
    if (requested === undefined) return patient.therapist_id;
    if (requested === null) return null;

    const target = await findActiveTherapist(db, requested);
    if (!target) {
      throw validationError([
        { path: 'therapist_id', message: 'El terapeuta debe ser un terapeuta activo.' },
      ]);
    }
    return target.id;
  }

  if (actor.role === 'assistant') return actor.tutor_id;
  return actor.id;
}

/** Resuelve el terapeuta resultante respetando que solo `admin` reasigna. */
export async function resolveUpdatedTherapist(
  db: Database,
  actor: AuthUser,
  current: number | null,
  requested: number | null | undefined,
): Promise<number | null> {
  if (requested === undefined) return current;

  if (actor.role !== 'admin') {
    if (requested !== current) {
      throw forbidden('Solo un administrador puede reasignar el terapeuta de una cita.');
    }
    return current;
  }

  if (requested === null) return null;

  const target = await findActiveTherapist(db, requested);
  if (!target) {
    throw validationError([
      { path: 'therapist_id', message: 'El terapeuta debe ser un terapeuta activo.' },
    ]);
  }
  return target.id;
}

export async function findAppointmentSeriesById(
  db: Database,
  seriesId: number,
): Promise<AppointmentSeriesRow | null> {
  return db.first<AppointmentSeriesRow>(
    `SELECT id, patient_id, therapist_id, title, type_color, frequency,
            interval_count, by_weekday, local_start_time, duration_minutes,
            timezone, starts_on, until_date, max_occurrences, notes,
            created_at, updated_at
     FROM appointment_series
     WHERE id = ?`,
    [seriesId],
  );
}

/** Normaliza una lista de días (`'mo, we'`) a `'MO,WE'` ordenada y sin duplicados. */
export function normalizeByWeekday(byWeekday: string | null | undefined): string | null {
  if (!byWeekday) return null;
  const tokens = byWeekday
    .split(',')
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);
  if (tokens.length === 0) return null;

  const unique = new Set<SeriesWeekday>();
  for (const token of tokens) {
    if (!SERIES_WEEKDAYS.includes(token as SeriesWeekday)) {
      throw validationError([
        {
          path: 'by_weekday',
          message: 'Los días de la semana deben ser códigos válidos (MO,TU,WE,TH,FR,SA,SU).',
        },
      ]);
    }
    unique.add(token as SeriesWeekday);
  }

  return SERIES_WEEKDAYS.filter((day) => unique.has(day)).join(',');
}

function weekdayOfDateOnly(dateOnly: string): SeriesWeekday {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return WEEKDAY_BY_UTC_DAY[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

/**
 * Genera fechas locales `YYYY-MM-DD` y sus instantes UTC equivalentes
 * respetando DST mediante `localDateTimeToIso`.
 */
export function generateSeriesOccurrences(input: {
  frequency: SeriesFrequency;
  interval_count?: number;
  by_weekday?: string | null;
  starts_on: string;
  local_start_time: string;
  duration_minutes: number;
  timeZone: string;
  until_date?: string | null;
  max_occurrences?: number | null;
  startOccurrenceIndex?: number;
}): GeneratedOccurrence[] {
  const intervalCount = input.interval_count ?? 1;
  if (intervalCount < 1) {
    throw validationError([
      { path: 'interval_count', message: 'El intervalo debe ser mayor o igual que 1.' },
    ]);
  }
  if (input.until_date && input.until_date < input.starts_on) {
    return [];
  }

  const hasUntil = Boolean(input.until_date);
  const hasMax = input.max_occurrences !== undefined && input.max_occurrences !== null;
  const maxCount = hasMax
    ? Math.min(input.max_occurrences!, MAX_SERIES_OCCURRENCES)
    : hasUntil
      ? MAX_SERIES_OCCURRENCES
      : DEFAULT_SERIES_MAX_OCCURRENCES;

  if (maxCount < 1) return [];

  const effectiveUntil = input.until_date
    ?? (hasMax
      ? addMonthsToDateOnly(input.starts_on, 60)
      : addMonthsToDateOnly(input.starts_on, DEFAULT_SERIES_WINDOW_MONTHS));

  const normalizedWeekdays = normalizeByWeekday(input.by_weekday);
  const localDates: string[] = [];

  if (input.frequency === 'monthly') {
    for (let idx = 0; localDates.length < maxCount; idx++) {
      const candidate = addMonthsToDateOnly(input.starts_on, idx * intervalCount);
      if (candidate > effectiveUntil) break;
      localDates.push(candidate);
    }
  } else {
    const stepWeeks = (input.frequency === 'biweekly' ? 2 : 1) * intervalCount;

    if (normalizedWeekdays) {
      const weekdaySet = new Set(normalizedWeekdays.split(',') as SeriesWeekday[]);
      const [year, month, day] = input.starts_on.split('-').map(Number);
      const utcDow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
      const mondayOffset = (utcDow + 6) % 7;
      const firstWeekMonday = addDaysToDateOnly(input.starts_on, -mondayOffset);

      outer: for (let weekIdx = 0; localDates.length < maxCount; weekIdx++) {
        const weekMonday = addDaysToDateOnly(firstWeekMonday, weekIdx * stepWeeks * 7);
        if (weekMonday > effectiveUntil) break;

        for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
          const candidate = addDaysToDateOnly(weekMonday, dayOffset);
          if (candidate < input.starts_on) continue;
          if (candidate > effectiveUntil) break outer;
          if (weekdaySet.has(weekdayOfDateOnly(candidate))) {
            localDates.push(candidate);
            if (localDates.length >= maxCount) break outer;
          }
        }
      }
    } else {
      for (let idx = 0; localDates.length < maxCount; idx++) {
        const candidate = addDaysToDateOnly(input.starts_on, idx * stepWeeks * 7);
        if (candidate > effectiveUntil) break;
        localDates.push(candidate);
      }
    }
  }

  const startIndex = input.startOccurrenceIndex ?? 1;
  const durationMs = input.duration_minutes * 60_000;

  return localDates.map((localDate, idx) => {
    const startIso = localDateTimeToIso(localDate, input.local_start_time, input.timeZone);
    const endIso = new Date(Date.parse(startIso) + durationMs).toISOString();
    return {
      occurrence_index: startIndex + idx,
      local_date: localDate,
      start_datetime: startIso,
      end_datetime: endIso,
    };
  });
}

/**
 * Consulta en un solo SELECT las citas activas en `[firstStart, lastEnd]`
 * y devuelve los cruces contra cada ocurrencia generada.
 */
export async function findSeriesConflicts(
  db: Database,
  input: {
    therapistId: number | null;
    status: AppointmentStatus;
    occurrences: readonly GeneratedOccurrence[];
    excludeSeriesFuture?: { seriesId: number; fromStartDatetime: string };
  },
): Promise<SeriesConflict[]> {
  if (input.therapistId === null) return [];
  if (!ACTIVE_APPOINTMENT_STATUSES.includes(input.status)) return [];
  if (input.occurrences.length === 0) return [];

  const firstStart = input.occurrences[0].start_datetime;
  const lastEnd = input.occurrences[input.occurrences.length - 1].end_datetime;

  const conditions = [
    'a.therapist_id = ?',
    "a.status IN ('pending', 'confirmed', 'completed')",
    'a.start_datetime < ?',
    'a.end_datetime > ?',
    THERAPIST_AGENDA_SCOPE_SQL,
  ];
  const params: Array<string | number> = [input.therapistId, lastEnd, firstStart];

  if (input.excludeSeriesFuture) {
    conditions.push(
      "(a.series_id IS NULL OR a.series_id <> ? OR a.start_datetime < ? OR a.status NOT IN ('pending', 'confirmed'))",
    );
    params.push(
      input.excludeSeriesFuture.seriesId,
      input.excludeSeriesFuture.fromStartDatetime,
    );
  }

  const existingRows = await db.all<{ id: number; start_datetime: string; end_datetime: string }>(
    `SELECT a.id, a.start_datetime, a.end_datetime
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY a.start_datetime ASC, a.id ASC`,
    params,
  );

  if (existingRows.length === 0) return [];

  const existingWindows = existingRows.map((row) => ({
    id: row.id,
    startMs: Date.parse(row.start_datetime),
    endMs: Date.parse(row.end_datetime),
    start_datetime: row.start_datetime,
    end_datetime: row.end_datetime,
  }));

  const conflicts: SeriesConflict[] = [];
  for (const occ of input.occurrences) {
    const occStartMs = Date.parse(occ.start_datetime);
    const occEndMs = Date.parse(occ.end_datetime);
    const hit = existingWindows.find(
      (win) => occStartMs < win.endMs && occEndMs > win.startMs,
    );
    if (hit) {
      conflicts.push({
        occurrence_index: occ.occurrence_index,
        date: occ.local_date,
        start_datetime: occ.start_datetime,
        end_datetime: occ.end_datetime,
        conflicting_appointment_id: hit.id,
        conflicting_start: hit.start_datetime,
        conflicting_end: hit.end_datetime,
      });
    }
  }

  return conflicts;
}

function buildCreateSeriesStatements(
  seriesInput: {
    patient_id: number;
    therapist_id: number | null;
    title: string;
    type_color: string;
    frequency: SeriesFrequency;
    interval_count: number;
    by_weekday: string | null;
    local_start_time: string;
    duration_minutes: number;
    timezone: string;
    starts_on: string;
    until_date: string | null;
    max_occurrences: number | null;
    notes: string | null;
    status: AppointmentStatus;
  },
  occurrences: readonly GeneratedOccurrence[],
): SqlStatement[] {
  const insertSeries: SqlStatement = {
    sql: `INSERT INTO appointment_series
            (patient_id, therapist_id, title, type_color, frequency, interval_count,
             by_weekday, local_start_time, duration_minutes, timezone, starts_on,
             until_date, max_occurrences, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    params: [
      seriesInput.patient_id,
      seriesInput.therapist_id,
      seriesInput.title,
      seriesInput.type_color,
      seriesInput.frequency,
      seriesInput.interval_count,
      seriesInput.by_weekday,
      seriesInput.local_start_time,
      seriesInput.duration_minutes,
      seriesInput.timezone,
      seriesInput.starts_on,
      seriesInput.until_date,
      seriesInput.max_occurrences,
      seriesInput.notes,
    ],
  };

  const insertOccurrences: SqlStatement[] = occurrences.map((occ) => ({
    sql: `INSERT INTO appointments
            (patient_id, therapist_id, title, start_datetime, end_datetime,
             status, type_color, notes, series_id, occurrence_index, is_exception)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT MAX(id) FROM appointment_series), ?, 0)`,
    params: [
      seriesInput.patient_id,
      seriesInput.therapist_id,
      seriesInput.title,
      occ.start_datetime,
      occ.end_datetime,
      seriesInput.status,
      seriesInput.type_color,
      seriesInput.notes,
      occ.occurrence_index,
    ],
  }));

  return [insertSeries, ...insertOccurrences];
}

/**
 * Crea la serie recurrente y materializa sus ocurrencias atómicamente con `db.batch`.
 * Valida solapamientos en una sola consulta previa; si hay choques y `!skip_conflicts`,
 * lanza `409 Conflict` con `{ conflicts }` en `details`.
 */
export async function createAppointmentSeries(
  db: Database,
  input: CreateSeriesInput,
): Promise<CreateSeriesResult> {
  const intervalCount = input.interval_count ?? 1;
  const normalizedWeekday = normalizeByWeekday(input.by_weekday);
  const status: AppointmentStatus = input.status ?? 'confirmed';
  const typeColor = input.type_color ?? DEFAULT_APPOINTMENT_COLOR;
  const notes = input.notes ?? null;
  const untilDate = input.until_date ?? null;
  const maxOccurrences = input.max_occurrences ?? null;

  const generated = generateSeriesOccurrences({
    frequency: input.frequency,
    interval_count: intervalCount,
    by_weekday: normalizedWeekday,
    starts_on: input.starts_on,
    local_start_time: input.local_start_time,
    duration_minutes: input.duration_minutes,
    timeZone: input.timezone,
    until_date: untilDate,
    max_occurrences: maxOccurrences,
  });

  if (generated.length === 0) {
    throw validationError([
      { path: 'until_date', message: 'La serie no genera ninguna cita en el rango indicado.' },
    ]);
  }

  const conflicts = await findSeriesConflicts(db, {
    therapistId: input.therapist_id,
    status,
    occurrences: generated,
  });

  if (conflicts.length > 0 && !input.skip_conflicts) {
    throw conflict('Existen conflictos de horario en una o más ocurrencias de la serie.', {
      conflicts,
    });
  }

  const conflictIndexSet = new Set(conflicts.map((item) => item.occurrence_index));
  const occurrencesToInsert = generated.filter(
    (occ) => !conflictIndexSet.has(occ.occurrence_index),
  );
  const skippedDates = conflicts.map((item) => item.date);

  if (occurrencesToInsert.length === 0) {
    throw conflict('Todas las fechas generadas presentan conflictos de horario.', {
      conflicts,
    });
  }

  const statements = buildCreateSeriesStatements(
    {
      patient_id: input.patient_id,
      therapist_id: input.therapist_id,
      title: input.title,
      type_color: typeColor,
      frequency: input.frequency,
      interval_count: intervalCount,
      by_weekday: normalizedWeekday,
      local_start_time: input.local_start_time,
      duration_minutes: input.duration_minutes,
      timezone: input.timezone,
      starts_on: input.starts_on,
      until_date: untilDate,
      max_occurrences: maxOccurrences,
      notes,
      status,
    },
    occurrencesToInsert,
  );

  const batchResults = await db.batch(statements);
  const seriesId = Number(batchResults[0]?.meta.last_row_id);
  if (!Number.isSafeInteger(seriesId) || seriesId < 1) {
    throw new Error('No se pudo obtener el identificador de la serie creada.');
  }

  const series = await findAppointmentSeriesById(db, seriesId);
  if (!series) {
    throw new Error('La serie recién creada no se pudo leer.');
  }

  const appointments = await db.all<AppointmentRow>(
    `${APPOINTMENT_SELECT}
     WHERE a.series_id = ?
     ORDER BY a.occurrence_index ASC, a.id ASC`,
    [seriesId],
  );

  return {
    series,
    appointments,
    skipped_dates: skippedDates,
  };
}

/**
 * Actualiza una cita individual o aplicando alcance recurrente:
 *   - `single`: solo la fila actual (si pertenece a una serie, marca `is_exception = 1`).
 *   - `following`: cierra la serie original en el día anterior, borra ocurrencias futuras
 *     `pending`/`confirmed` (conserva `completed`) y crea una nueva serie desde la fecha editada.
 *   - `series`: actualiza `title`, `type_color` y `notes` en la serie y en ocurrencias
 *     no completadas ni marcadas como excepción.
 */
export async function updateAppointmentWithScope(
  db: Database,
  input: {
    appointment: AppointmentRow;
    scope: AppointmentScope;
    patch: UpdateAppointmentPatch;
    timeZone: string;
  },
): Promise<AppointmentRow> {
  const { appointment, scope, patch, timeZone } = input;
  const nowIso = new Date().toISOString();

  if (scope === 'single' || appointment.series_id === null) {
    const patientId = patch.patient_id ?? appointment.patient_id;
    const therapistId = patch.therapist_id === undefined
      ? appointment.therapist_id
      : patch.therapist_id;
    const start = patch.start_datetime ?? appointment.start_datetime;
    const end = patch.end_datetime ?? appointment.end_datetime;

    if (Date.parse(end) <= Date.parse(start)) {
      throw validationError([
        { path: 'end_datetime', message: 'La fecha de fin debe ser posterior a la de inicio.' },
      ]);
    }

    const status = patch.status ?? appointment.status;
    const typeColor = patch.type_color === undefined
      ? appointment.type_color
      : (patch.type_color ?? DEFAULT_APPOINTMENT_COLOR);
    const notes = patch.notes === undefined ? appointment.notes : patch.notes;
    const isException = appointment.series_id !== null ? 1 : appointment.is_exception;

    await assertNoAppointmentOverlap(db, {
      therapistId,
      start,
      end,
      status,
      excludeId: appointment.id,
    });

    await db.run(
      `UPDATE appointments
       SET patient_id = ?, therapist_id = ?, title = ?, start_datetime = ?,
           end_datetime = ?, status = ?, type_color = ?, notes = ?,
           is_exception = ?, updated_at = ?
       WHERE id = ?`,
      [
        patientId,
        therapistId,
        patch.title ?? appointment.title,
        start,
        end,
        status,
        typeColor,
        notes,
        isException,
        nowIso,
        appointment.id,
      ],
    );

    const updated = await findAppointmentById(db, appointment.id);
    if (!updated) throw new Error('La cita actualizada no se pudo leer.');
    return updated;
  }

  const series = await findAppointmentSeriesById(db, appointment.series_id);
  if (!series) {
    // Integridad defensiva: si la serie no existe, cae a actualización individual.
    return updateAppointmentWithScope(db, {
      ...input,
      appointment: { ...appointment, series_id: null },
      scope: 'single',
    });
  }

  if (scope === 'series') {
    const nextTitle = patch.title ?? series.title;
    const nextColor = patch.type_color === undefined
      ? series.type_color
      : (patch.type_color ?? DEFAULT_APPOINTMENT_COLOR);
    const nextNotes = patch.notes === undefined ? series.notes : patch.notes;

    await db.batch([
      {
        sql: `UPDATE appointment_series
              SET title = ?, type_color = ?, notes = ?, updated_at = ?
              WHERE id = ?`,
        params: [nextTitle, nextColor, nextNotes, nowIso, series.id],
      },
      {
        sql: `UPDATE appointments
              SET title = ?, type_color = ?, notes = ?, updated_at = ?
              WHERE series_id = ? AND status <> 'completed' AND is_exception = 0`,
        params: [nextTitle, nextColor, nextNotes, nowIso, series.id],
      },
    ]);

    const updated = await findAppointmentById(db, appointment.id);
    if (!updated) throw new Error('La cita actualizada no se pudo leer.');
    return updated;
  }

  // scope === 'following'
  const start = patch.start_datetime ?? appointment.start_datetime;
  const end = patch.end_datetime ?? appointment.end_datetime;
  const durationMinutes = Math.round((Date.parse(end) - Date.parse(start)) / 60_000);

  if (Date.parse(end) <= Date.parse(start)) {
    throw validationError([
      { path: 'end_datetime', message: 'La fecha de fin debe ser posterior a la de inicio.' },
    ]);
  }
  if (durationMinutes < 5 || durationMinutes > 720) {
    throw validationError([
      { path: 'end_datetime', message: 'La duración de la cita debe estar entre 5 y 720 minutos.' },
    ]);
  }

  const seriesTz = series.timezone || timeZone;
  const targetLocalDate = isoToClinicDateAndTime(appointment.start_datetime, seriesTz).date;
  const closedUntilDate = addDaysToDateOnly(targetLocalDate, -1);
  const { date: newStartsOn, time: newLocalStartTime } = isoToClinicDateAndTime(start, seriesTz);

  const patientId = patch.patient_id ?? appointment.patient_id;
  const therapistId = patch.therapist_id === undefined
    ? appointment.therapist_id
    : patch.therapist_id;
  const nextTitle = patch.title ?? appointment.title;
  const nextColor = patch.type_color === undefined
    ? appointment.type_color
    : (patch.type_color ?? DEFAULT_APPOINTMENT_COLOR);
  const nextNotes = patch.notes === undefined ? appointment.notes : patch.notes;
  const nextStatus: AppointmentStatus = patch.status
    ?? (appointment.status === 'pending' || appointment.status === 'confirmed'
      ? appointment.status
      : 'confirmed');

  let newMaxOccurrences: number | null = null;
  if (series.max_occurrences !== null) {
    const keptRow = await db.first<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM appointments
       WHERE series_id = ?
         AND NOT (start_datetime >= ? AND status IN ('pending', 'confirmed'))`,
      [series.id, appointment.start_datetime],
    );
    const keptCount = Number(keptRow?.total ?? 0);
    newMaxOccurrences = Math.max(1, series.max_occurrences - keptCount);
  }

  const newUntilDate = series.until_date && series.until_date >= newStartsOn
    ? series.until_date
    : null;

  const newOccurrences = generateSeriesOccurrences({
    frequency: series.frequency,
    interval_count: series.interval_count,
    by_weekday: series.by_weekday,
    starts_on: newStartsOn,
    local_start_time: newLocalStartTime,
    duration_minutes: durationMinutes,
    timeZone: seriesTz,
    until_date: newUntilDate,
    max_occurrences: newMaxOccurrences,
  });

  if (newOccurrences.length === 0) {
    throw validationError([
      { path: 'start_datetime', message: 'No se pudieron generar ocurrencias para la nueva serie.' },
    ]);
  }

  const conflicts = await findSeriesConflicts(db, {
    therapistId,
    status: nextStatus,
    occurrences: newOccurrences,
    excludeSeriesFuture: {
      seriesId: series.id,
      fromStartDatetime: appointment.start_datetime,
    },
  });

  if (conflicts.length > 0) {
    throw conflict('Existen conflictos de horario en una o más ocurrencias futuras.', {
      conflicts,
    });
  }

  const createStatements = buildCreateSeriesStatements(
    {
      patient_id: patientId,
      therapist_id: therapistId,
      title: nextTitle,
      type_color: nextColor,
      frequency: series.frequency,
      interval_count: series.interval_count,
      by_weekday: series.by_weekday,
      local_start_time: newLocalStartTime,
      duration_minutes: durationMinutes,
      timezone: seriesTz,
      starts_on: newStartsOn,
      until_date: newUntilDate,
      max_occurrences: newMaxOccurrences,
      notes: nextNotes,
      status: nextStatus,
    },
    newOccurrences,
  );

  const batchResults = await db.batch([
    {
      sql: `UPDATE appointment_series
            SET until_date = ?, updated_at = ?
            WHERE id = ?`,
      params: [closedUntilDate, nowIso, series.id],
    },
    {
      sql: `DELETE FROM appointments
            WHERE series_id = ?
              AND start_datetime >= ?
              AND status IN ('pending', 'confirmed')`,
      params: [series.id, appointment.start_datetime],
    },
    ...createStatements,
  ]);

  const newSeriesId = Number(batchResults[2]?.meta.last_row_id);
  const firstCreated = Number.isSafeInteger(newSeriesId) && newSeriesId > 0
    ? await db.first<AppointmentRow>(
      `${APPOINTMENT_SELECT}
       WHERE a.series_id = ?
       ORDER BY a.occurrence_index ASC, a.id ASC
       LIMIT 1`,
      [newSeriesId],
    )
    : null;

  if (!firstCreated) {
    throw new Error('La nueva serie de citas no se pudo leer.');
  }

  return firstCreated;
}

/**
 * Elimina una cita o ocurrencias de una serie conservando el historial clínico
 * (`status = 'completed'`).
 */
export async function deleteAppointmentWithScope(
  db: Database,
  input: {
    appointment: AppointmentRow;
    scope: AppointmentScope;
    timeZone: string;
  },
): Promise<DeleteAppointmentResult> {
  const { appointment, scope, timeZone } = input;

  if (scope === 'single' || appointment.series_id === null) {
    const res = await db.run('DELETE FROM appointments WHERE id = ?', [appointment.id]);
    return {
      message: 'Cita eliminada correctamente',
      id: appointment.id,
      deleted_count: Number(res.meta.changes ?? 0),
    };
  }

  const series = await findAppointmentSeriesById(db, appointment.series_id);
  const seriesId = appointment.series_id;

  if (scope === 'following') {
    const seriesTz = series?.timezone || timeZone;
    const targetLocalDate = isoToClinicDateAndTime(appointment.start_datetime, seriesTz).date;
    const closedUntilDate = addDaysToDateOnly(targetLocalDate, -1);
    const nowIso = new Date().toISOString();

    const results = await db.batch([
      {
        sql: `DELETE FROM appointments
              WHERE series_id = ?
                AND start_datetime >= ?
                AND status <> 'completed'`,
        params: [seriesId, appointment.start_datetime],
      },
      {
        sql: `UPDATE appointment_series
              SET until_date = ?, updated_at = ?
              WHERE id = ?`,
        params: [closedUntilDate, nowIso, seriesId],
      },
    ]);

    return {
      message: 'Citas siguientes eliminadas correctamente',
      id: appointment.id,
      deleted_count: Number(results[0]?.meta.changes ?? 0),
    };
  }

  // scope === 'series'
  const delResult = await db.run(
    `DELETE FROM appointments
     WHERE series_id = ? AND status <> 'completed'`,
    [seriesId],
  );

  const remaining = await db.first<{ total: number }>(
    'SELECT COUNT(*) AS total FROM appointments WHERE series_id = ?',
    [seriesId],
  );
  if (Number(remaining?.total ?? 0) === 0) {
    await db.run('DELETE FROM appointment_series WHERE id = ?', [seriesId]);
  }

  return {
    message: 'Serie de citas eliminada correctamente',
    id: appointment.id,
    deleted_count: Number(delResult.meta.changes ?? 0),
  };
}
