import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest, forbidden, notFound, validationError } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { requirePatientAccess } from '../../lib/patients';
import { canManageSession, findSessionById } from '../../lib/sessions';
import { clinicTimeZone, sessionDateToInstant } from '../../lib/time';
import {
  dateOrDateTime,
  idParam,
  integer,
  nullable,
  object,
  optional,
  parseBody,
  parseParams,
  string,
} from '../../lib/validation';
import {
  changedFieldNames,
  recordActivityAudit,
  requestIpAddress,
  requestUserAgent,
} from '../../lib/activity-audit';

const idSchema = object({ id: idParam() });

const MAX_NOTE_LENGTH = 20_000;

const updateSessionSchema = object({
  session_date: optional(dateOrDateTime()),
  subjective: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  objective: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  assessment: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  plan: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  general_notes: nullable(optional(string({ min: 1, max: MAX_NOTE_LENGTH }))),
  // Se declaran solo para rechazarlos: la sesión no cambia de paciente ni de autor.
  patient_id: nullable(optional(integer({ min: 1 }))),
  therapist_id: nullable(optional(integer({ min: 1 }))),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const session = await findSessionById(db, id);
  if (!session) throw notFound('La sesión solicitada no existe.');

  // Distingue 403 (paciente fuera de alcance) de 404 (sesión inexistente).
  await requirePatientAccess(db, actor, session.patient_id);

  return context.ok(session);
});

export const onRequestPut: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const session = await findSessionById(db, id);
  if (!session) throw notFound('La sesión solicitada no existe.');

  const patient = await requirePatientAccess(db, actor, session.patient_id);
  if (!canManageSession(actor, session, patient)) {
    throw forbidden('Solo el autor de la sesión, el responsable del paciente o un administrador pueden editarla.');
  }

  const body = await parseBody(context.request, updateSessionSchema);
  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }
  if (body.patient_id !== undefined) {
    throw badRequest('No se puede cambiar el paciente de una sesión.');
  }
  if (body.therapist_id !== undefined) {
    throw badRequest('No se puede cambiar el terapeuta de una sesión.');
  }

  const timeZone = clinicTimeZone(context.env);
  const sessionDate = body.session_date
    ? sessionDateToInstant(body.session_date, timeZone)
    : session.session_date;

  if (body.session_date !== undefined && actor.role !== 'admin' && Date.parse(sessionDate) > Date.now()) {
    throw validationError([
      { path: 'session_date', message: 'La fecha de la sesión no puede ser futura.' },
    ]);
  }

  await db.run(
    `UPDATE sessions
     SET session_date = ?, subjective = ?, objective = ?, assessment = ?, plan = ?,
         general_notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      sessionDate,
      body.subjective === undefined ? session.subjective : body.subjective,
      body.objective === undefined ? session.objective : body.objective,
      body.assessment === undefined ? session.assessment : body.assessment,
      body.plan === undefined ? session.plan : body.plan,
      body.general_notes === undefined ? session.general_notes : body.general_notes,
      new Date().toISOString(),
      id,
    ],
  );

  const fields = changedFieldNames(
    session as unknown as Record<string, unknown>,
    {
      ...session,
      session_date: sessionDate,
      subjective: body.subjective === undefined ? session.subjective : body.subjective,
      objective: body.objective === undefined ? session.objective : body.objective,
      assessment: body.assessment === undefined ? session.assessment : body.assessment,
      plan: body.plan === undefined ? session.plan : body.plan,
      general_notes: body.general_notes === undefined ? session.general_notes : body.general_notes,
    } as unknown as Record<string, unknown>,
    ['session_date', 'subjective', 'objective', 'assessment', 'plan', 'general_notes'],
  );
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'session',
    entityId: id,
    patientId: session.patient_id,
    action: 'updated',
    summary: 'Sesión clínica actualizada',
    metadata: { fields },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  const updated = await findSessionById(db, id);
  if (!updated) throw new Error('La sesión actualizada no se pudo leer.');

  return context.ok(updated);
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const session = await findSessionById(db, id);
  if (!session) throw notFound('La sesión solicitada no existe.');

  const patient = await requirePatientAccess(db, actor, session.patient_id);
  if (!canManageSession(actor, session, patient)) {
    throw forbidden('Solo el autor de la sesión, el responsable del paciente o un administrador pueden eliminarla.');
  }

  await db.run('DELETE FROM sessions WHERE id = ?', [id]);
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'session',
    entityId: id,
    patientId: session.patient_id,
    action: 'deleted',
    summary: 'Sesión clínica eliminada',
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.deleted(id, 'Sesión eliminada correctamente');
});
