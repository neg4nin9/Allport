import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { validationError } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { findActiveTherapist } from '../../lib/users';
import { clinicalScope, requirePatientAccess } from '../../lib/patients';
import { findSessionById, listSessions } from '../../lib/sessions';
import {
  clinicTimeZone,
  endOfRangeIso,
  sessionDateToInstant,
  startOfRangeIso,
} from '../../lib/time';
import {
  dateOrDateTime,
  integer,
  nullable,
  object,
  optional,
  paginationFields,
  parseBody,
  parseQuery,
  string,
} from '../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../lib/activity-audit';

const MAX_NOTE_LENGTH = 20_000;

/**
 * Campos SOAP. El contrato no exige ningún apartado: una sesión puede guardar
 * solo la fecha, solo notas generales o cualquier combinación.
 */
const sessionBodyFields = {
  session_date: optional(dateOrDateTime()),
  subjective: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  objective: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  assessment: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  plan: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  general_notes: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
};

const createSessionSchema = object({
  patient_id: integer({ min: 1 }),
  therapist_id: nullable(optional(integer({ min: 1 }))),
  ...sessionBodyFields,
});

/** Valida que el rango solicitado no esté invertido. */
function assertRange(fromDate: string, toDate: string): void {
  if (Date.parse(fromDate) > Date.parse(toDate)) {
    throw validationError([
      { path: 'from_date', message: 'La fecha inicial no puede ser posterior a la final.' },
    ]);
  }
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);

  const query = parseQuery(context.request, object({
    patient_id: integer({ min: 1, coerce: true }).optional(),
    therapist_id: integer({ min: 1, coerce: true }).optional(),
    from_date: optional(dateOrDateTime()),
    to_date: optional(dateOrDateTime()),
    ...paginationFields(100, 50),
  }));

  const timeZone = clinicTimeZone(context.env);
  const fromDate = query.from_date ? startOfRangeIso(query.from_date, timeZone) : undefined;
  const toDate = query.to_date ? endOfRangeIso(query.to_date, timeZone) : undefined;
  if (fromDate !== undefined && toDate !== undefined) assertRange(fromDate, toDate);

  const db = getDatabase(context.env);

  // Un filtro por paciente fuera de alcance responde 403/404 en lugar de un
  // listado vacío, igual que las rutas anidadas.
  if (query.patient_id !== undefined) {
    await requirePatientAccess(db, actor, query.patient_id);
  }

  const result = await listSessions(db, scope, {
    patientId: query.patient_id,
    therapistId: query.therapist_id,
    fromDate,
    toDate,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  // 403 inmediato para asistentes sin tutor, antes de leer datos clínicos.
  clinicalScope(actor);

  const body = await parseBody(context.request, createSessionSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientAccess(db, actor, body.patient_id);

  // El autor solo puede ser el usuario de la sesión; únicamente `admin` puede
  // atribuir la sesión a otro terapeuta.
  let therapistId: number;
  if (actor.role === 'admin') {
    if (body.therapist_id === null) {
      throw validationError([
        { path: 'therapist_id', message: 'El terapeuta debe ser un terapeuta activo.' },
      ]);
    }
    if (body.therapist_id === undefined) {
      therapistId = patient.therapist_id;
    } else {
      const target = await findActiveTherapist(db, body.therapist_id);
      if (!target) {
        throw validationError([
          { path: 'therapist_id', message: 'El terapeuta debe ser un terapeuta activo.' },
        ]);
      }
      therapistId = target.id;
    }
  } else {
    therapistId = actor.id;
  }

  const timeZone = clinicTimeZone(context.env);
  const sessionDate = body.session_date
    ? sessionDateToInstant(body.session_date, timeZone)
    : new Date().toISOString();

  // Solo `admin` puede registrar sesiones con fecha futura.
  if (actor.role !== 'admin' && Date.parse(sessionDate) > Date.now()) {
    throw validationError([
      { path: 'session_date', message: 'La fecha de la sesión no puede ser futura.' },
    ]);
  }

  const result = await db.run(
    `INSERT INTO sessions
       (patient_id, therapist_id, session_date, subjective, objective, assessment, plan, general_notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.patient_id,
      therapistId,
      sessionDate,
      body.subjective ?? null,
      body.objective ?? null,
      body.assessment ?? null,
      body.plan ?? null,
      body.general_notes ?? null,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const session = await findSessionById(db, id);
  if (!session) throw new Error('La sesión recién creada no se pudo leer.');
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'session',
    entityId: id,
    patientId: body.patient_id,
    action: 'created',
    summary: 'Sesión clínica creada',
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.created(session);
});
