import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { validationError } from '../../lib/errors';
import { requireAuth, type AuthUser } from '../../lib/auth';
import { findActiveTherapist } from '../../lib/users';
import {
  clinicalScope,
  requirePatientAccess,
  type PatientRow,
} from '../../lib/patients';
import {
  APPOINTMENT_COLOR_PATTERN,
  APPOINTMENT_STATUSES,
  DEFAULT_APPOINTMENT_COLOR,
  assertNoAppointmentOverlap,
  findAppointmentById,
  listAppointments,
} from '../../lib/appointments';
import {
  clinicTimeZone,
  endOfRangeIso,
  startOfRangeIso,
} from '../../lib/time';
import {
  dateOrDateTime,
  integer,
  isoDateTime,
  nullable,
  object,
  oneOf,
  optional,
  paginationFields,
  parseBody,
  parseQuery,
  string,
} from '../../lib/validation';

const titleField = string({ trim: true, min: 1, max: 200 });
const colorField = nullable(optional(string({
  pattern: APPOINTMENT_COLOR_PATTERN,
  patternMessage: 'El color debe tener el formato #RGB o #RRGGBB.',
})));
const notesField = nullable(optional(string({ min: 1, max: 5_000 })));

const createAppointmentSchema = object({
  patient_id: integer({ min: 1 }),
  therapist_id: nullable(optional(integer({ min: 1 }))),
  title: titleField,
  start_datetime: isoDateTime(),
  end_datetime: isoDateTime(),
  status: oneOf(APPOINTMENT_STATUSES).default('confirmed'),
  type_color: colorField,
  notes: notesField,
});

/** La fecha de fin debe ser estrictamente posterior a la de inicio. */
function assertInterval(start: string, end: string): void {
  if (Date.parse(end) <= Date.parse(start)) {
    throw validationError([
      { path: 'end_datetime', message: 'La fecha de fin debe ser posterior a la de inicio.' },
    ]);
  }
}

/** El rango consultado no puede estar invertido. */
function assertRange(fromDate: string, toDate: string): void {
  if (Date.parse(fromDate) > Date.parse(toDate)) {
    throw validationError([
      { path: 'startDate', message: 'La fecha inicial no puede ser posterior a la final.' },
    ]);
  }
}

/**
 * Terapeuta de una cita nueva: `admin` puede elegir (o dejar `null`),
 * `assistant` usa su tutor y `therapist` se asigna a sí mismo.
 */
async function resolveCreateTherapist(
  db: ReturnType<typeof getDatabase>,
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

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);

  const query = parseQuery(context.request, object({
    patient_id: integer({ min: 1, coerce: true }).optional(),
    therapist_id: integer({ min: 1, coerce: true }).optional(),
    status: optional(oneOf(APPOINTMENT_STATUSES)),
    startDate: optional(dateOrDateTime()),
    endDate: optional(dateOrDateTime()),
    ...paginationFields(200, 100),
  }));

  const timeZone = clinicTimeZone(context.env);
  const startDate = query.startDate ? startOfRangeIso(query.startDate, timeZone) : undefined;
  const endDate = query.endDate ? endOfRangeIso(query.endDate, timeZone) : undefined;
  if (startDate !== undefined && endDate !== undefined) assertRange(startDate, endDate);

  const db = getDatabase(context.env);

  // Un filtro por paciente fuera de alcance responde 403/404 en lugar de un
  // listado vacío, igual que las rutas anidadas.
  if (query.patient_id !== undefined) {
    await requirePatientAccess(db, actor, query.patient_id);
  }

  const result = await listAppointments(db, scope, {
    patientId: query.patient_id,
    therapistId: query.therapist_id,
    status: query.status,
    startDate,
    endDate,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  // 403 inmediato para asistentes sin tutor, antes de leer datos clínicos.
  clinicalScope(actor);

  const body = await parseBody(context.request, createAppointmentSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientAccess(db, actor, body.patient_id);
  const therapistId = await resolveCreateTherapist(db, actor, body.therapist_id, patient);

  assertInterval(body.start_datetime, body.end_datetime);
  await assertNoAppointmentOverlap(db, {
    therapistId,
    start: body.start_datetime,
    end: body.end_datetime,
    status: body.status,
  });

  const result = await db.run(
    `INSERT INTO appointments
       (patient_id, therapist_id, title, start_datetime, end_datetime, status, type_color, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.patient_id,
      therapistId,
      body.title,
      body.start_datetime,
      body.end_datetime,
      body.status,
      body.type_color ?? DEFAULT_APPOINTMENT_COLOR,
      body.notes ?? null,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const appointment = await findAppointmentById(db, id);
  if (!appointment) throw new Error('La cita recién creada no se pudo leer.');

  return context.created(appointment);
});
