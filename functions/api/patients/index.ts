import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest, validationError, type ValidationIssue } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { buildPatientCreatedAuditStatement } from '../../lib/audit';
import { findActiveTherapist } from '../../lib/users';
import {
  clinicalScope,
  findPatientById,
  isSessionOverdue,
  listPatients,
} from '../../lib/patients';
import {
  dateOnly,
  email,
  integer,
  nullable,
  object,
  oneOf,
  paginationFields,
  parseBody,
  parseQuery,
  search,
  string,
  optional,
} from '../../lib/validation';

const patientBodyFields = {
  first_name: string({ trim: true, min: 1, max: 100 }),
  last_name: string({ trim: true, min: 1, max: 100 }),
  dob: nullable(optional(dateOnly())),
  phone: nullable(optional(string({ trim: true, min: 1, max: 40 }))),
  email: nullable(optional(email())),
  emergency_contact_name: nullable(optional(string({ trim: true, min: 1, max: 150 }))),
  emergency_contact_phone: nullable(optional(string({ trim: true, min: 1, max: 40 }))),
  medical_history: nullable(optional(string({ trim: true, min: 1, max: 10_000 }))),
};

const createPatientSchema = object({
  ...patientBodyFields,
  therapist_id: nullable(optional(integer({ min: 1 }))),
});

/** Fecha de hoy en UTC; `dob` no puede ser futura. */
function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);

  const query = parseQuery(context.request, object({
    search: search(),
    therapist_id: integer({ min: 1, coerce: true }).optional(),
    status: oneOf(['active', 'archived', 'all'] as const).default('active'),
    ...paginationFields(200, 50),
  }));

  if (query.therapist_id !== undefined && actor.role !== 'admin') {
    throw validationError([
      { path: 'therapist_id', message: 'Solo un administrador puede filtrar por responsable.' },
    ]);
  }

  const db = getDatabase(context.env);
  const result = await listPatients(db, scope, {
    search: query.search,
    therapistId: query.therapist_id,
    status: query.status,
    limit: query.limit,
    offset: query.offset,
  });

  const data = await Promise.all(
    result.data.map(async (p) => {
      const [lastSession, nextAppointment] = await Promise.all([
        db.first<{ session_date: string }>(
          'SELECT session_date FROM sessions WHERE patient_id = ? ORDER BY session_date DESC, id DESC LIMIT 1',
          [p.id],
        ),
        db.first<{ start_datetime: string }>(
          `SELECT start_datetime FROM appointments
           WHERE patient_id = ? AND status IN ('pending', 'confirmed') AND start_datetime >= ?
           ORDER BY start_datetime ASC, id ASC LIMIT 1`,
          [p.id, new Date().toISOString()],
        ),
      ]);
      return {
        ...p,
        overdue_session: await isSessionOverdue(db, p.id, p.session_frequency_weeks),
        last_session_date: lastSession?.session_date ?? null,
        next_appointment_date: nextAppointment?.start_datetime ?? null,
      };
    }),
  );

  return context.paginated(data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  // Lanza 403 para asistentes sin tutor antes de cualquier lectura clínica.
  clinicalScope(actor);

  const body = await parseBody(context.request, createPatientSchema);
  const issues: ValidationIssue[] = [];

  if (body.dob && body.dob > todayIsoDate()) {
    issues.push({ path: 'dob', message: 'La fecha de nacimiento no puede ser futura.' });
  }

  if (actor.role !== 'admin' && body.therapist_id !== undefined) {
    issues.push({ path: 'therapist_id', message: 'Solo un administrador puede asignar el responsable.' });
  }

  if (issues.length > 0) throw validationError(issues);

  const db = getDatabase(context.env);

  let therapistId: number;
  if (actor.role === 'admin') {
    if (body.therapist_id === null) {
      throw validationError([
        { path: 'therapist_id', message: 'El responsable debe ser un terapeuta activo.' },
      ]);
    }
    if (body.therapist_id === undefined) {
      therapistId = actor.id;
    } else {
      const target = await findActiveTherapist(db, body.therapist_id);
      if (!target) {
        throw validationError([
          { path: 'therapist_id', message: 'El responsable debe ser un terapeuta activo.' },
        ]);
      }
      therapistId = body.therapist_id;
    }
  } else if (actor.role === 'therapist') {
    therapistId = actor.id;
  } else {
    // clinicalScope ya garantizó que el asistente tiene tutor.
    if (actor.tutor_id === null) {
      throw badRequest('El asistente no tiene un tutor asignado.');
    }
    therapistId = actor.tutor_id;
  }

  const now = new Date().toISOString();
  const results = await context.env.DB.batch([
    context.env.DB
      .prepare(
        `INSERT INTO patients
           (therapist_id, first_name, last_name, dob, phone, email,
            emergency_contact_name, emergency_contact_phone, medical_history)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        therapistId,
        body.first_name,
        body.last_name,
        body.dob ?? null,
        body.phone ?? null,
        body.email ?? null,
        body.emergency_contact_name ?? null,
        body.emergency_contact_phone ?? null,
        body.medical_history ?? null,
      ),
    buildPatientCreatedAuditStatement(context.env.DB, actor.id, now),
  ]);

  const id = Number(results[0]?.meta.last_row_id);
  const patient = await findPatientById(db, id);
  if (!patient) throw new Error('El paciente recién creado no se pudo leer.');

  return context.created(patient);
});
