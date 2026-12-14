import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { validationError } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../lib/patients';
import {
  APPOINTMENT_COLOR_PATTERN,
  APPOINTMENT_STATUSES,
  MAX_SERIES_OCCURRENCES,
  SERIES_FREQUENCIES,
  createAppointmentSeries,
  resolveCreateTherapist,
} from '../../lib/appointments';
import { clinicTimeZone } from '../../lib/time';
import {
  boolean,
  dateOnly,
  integer,
  nullable,
  object,
  oneOf,
  optional,
  parseBody,
  string,
} from '../../lib/validation';

const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const BY_WEEKDAY_PATTERN = /^(?:MO|TU|WE|TH|FR|SA|SU)(?:\s*,\s*(?:MO|TU|WE|TH|FR|SA|SU))*$/i;

const createSeriesSchema = object({
  patient_id: integer({ min: 1 }),
  therapist_id: nullable(optional(integer({ min: 1 }))),
  title: string({ trim: true, min: 1, max: 200 }),
  type_color: nullable(optional(string({
    pattern: APPOINTMENT_COLOR_PATTERN,
    patternMessage: 'El color debe tener el formato #RGB o #RRGGBB.',
  }))),
  frequency: oneOf(SERIES_FREQUENCIES),
  interval_count: integer({ min: 1, max: 52 }).default(1),
  by_weekday: nullable(optional(string({
    trim: true,
    min: 2,
    max: 32,
    pattern: BY_WEEKDAY_PATTERN,
    patternMessage: 'Los días de la semana deben ser códigos válidos (MO,TU,WE,TH,FR,SA,SU).',
  }))),
  starts_on: dateOnly(),
  local_start_time: string({
    trim: true,
    pattern: LOCAL_TIME_PATTERN,
    patternMessage: 'La hora local debe tener el formato HH:MM (00:00 a 23:59).',
  }),
  duration_minutes: integer({ min: 5, max: 720 }),
  until_date: nullable(optional(dateOnly())),
  max_occurrences: nullable(optional(integer({ min: 1, max: MAX_SERIES_OCCURRENCES }))),
  status: oneOf(APPOINTMENT_STATUSES).default('confirmed'),
  notes: nullable(optional(string({ min: 1, max: 5_000 }))),
  skip_conflicts: boolean({ default: false }),
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  // 403 inmediato para asistentes sin tutor, antes de leer datos clínicos.
  clinicalScope(actor);

  const body = await parseBody(context.request, createSeriesSchema);

  if (body.until_date && body.until_date < body.starts_on) {
    throw validationError([
      { path: 'until_date', message: 'La fecha límite debe ser igual o posterior a la fecha de inicio.' },
    ]);
  }

  const db = getDatabase(context.env);
  const patient = await requirePatientAccess(db, actor, body.patient_id);
  const therapistId = await resolveCreateTherapist(db, actor, body.therapist_id, patient);
  const timeZone = clinicTimeZone(context.env);

  const result = await createAppointmentSeries(db, {
    patient_id: body.patient_id,
    therapist_id: therapistId,
    title: body.title,
    type_color: body.type_color,
    frequency: body.frequency,
    interval_count: body.interval_count,
    by_weekday: body.by_weekday,
    local_start_time: body.local_start_time,
    duration_minutes: body.duration_minutes,
    timezone: timeZone,
    starts_on: body.starts_on,
    until_date: body.until_date,
    max_occurrences: body.max_occurrences,
    status: body.status,
    notes: body.notes,
    skip_conflicts: body.skip_conflicts,
  });

  return context.created(result);
});
