import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { requirePatientAccess } from '../../lib/patients';
import {
  APPOINTMENT_COLOR_PATTERN,
  APPOINTMENT_SCOPES,
  APPOINTMENT_STATUSES,
  canManageAppointment,
  deleteAppointmentWithScope,
  findAppointmentById,
  resolveUpdatedTherapist,
  updateAppointmentWithScope,
} from '../../lib/appointments';
import { clinicTimeZone } from '../../lib/time';
import {
  idParam,
  integer,
  isoDateTime,
  nullable,
  object,
  oneOf,
  optional,
  parseBody,
  parseParams,
  parseQuery,
  string,
} from '../../lib/validation';
import {
  changedFieldNames,
  recordActivityAudit,
  requestIpAddress,
  requestUserAgent,
} from '../../lib/activity-audit';

const paramsSchema = object({ id: idParam() });
const scopeQuerySchema = object({
  scope: oneOf(APPOINTMENT_SCOPES).default('single'),
});

const updateAppointmentSchema = object({
  patient_id: optional(integer({ min: 1 })),
  therapist_id: nullable(optional(integer({ min: 1 }))),
  title: optional(string({ trim: true, min: 1, max: 200 })),
  start_datetime: optional(isoDateTime()),
  end_datetime: optional(isoDateTime()),
  status: optional(oneOf(APPOINTMENT_STATUSES)),
  type_color: nullable(optional(string({
    pattern: APPOINTMENT_COLOR_PATTERN,
    patternMessage: 'El color debe tener el formato #RGB o #RRGGBB.',
  }))),
  notes: nullable(optional(string({ min: 1, max: 5_000 }))),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const appointment = await findAppointmentById(db, id);
  if (!appointment) throw notFound('La cita solicitada no existe.');

  // Distingue 403 (paciente fuera de alcance) de 404 (cita inexistente).
  await requirePatientAccess(db, actor, appointment.patient_id);

  return context.ok(appointment);
});

/**
 * `PUT` y `PATCH` comparten semántica: actualización parcial con soporte
 * para `?scope=single|following|series` (por defecto `single`).
 */
const updateAppointment: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const { scope } = parseQuery(context.request, scopeQuerySchema);
  const db = getDatabase(context.env);

  const appointment = await findAppointmentById(db, id);
  if (!appointment) throw notFound('La cita solicitada no existe.');

  await requirePatientAccess(db, actor, appointment.patient_id);

  const body = await parseBody(context.request, updateAppointmentSchema);
  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }

  let patientId = appointment.patient_id;
  if (body.patient_id !== undefined && body.patient_id !== appointment.patient_id) {
    await requirePatientAccess(db, actor, body.patient_id);
    patientId = body.patient_id;
  }

  const therapistId = await resolveUpdatedTherapist(
    db,
    actor,
    appointment.therapist_id,
    body.therapist_id,
  );

  const updated = await updateAppointmentWithScope(db, {
    appointment,
    scope,
    patch: {
      patient_id: patientId,
      therapist_id: therapistId,
      title: body.title,
      start_datetime: body.start_datetime,
      end_datetime: body.end_datetime,
      status: body.status,
      type_color: body.type_color,
      notes: body.notes,
    },
    timeZone: clinicTimeZone(context.env),
  });

  const fields = changedFieldNames(
    appointment as unknown as Record<string, unknown>,
    updated as unknown as Record<string, unknown>,
    ['patient_id', 'therapist_id', 'title', 'start_datetime', 'end_datetime', 'status', 'type_color', 'notes'],
  );
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'appointment',
    entityId: id,
    patientId: patientId,
    action: 'updated',
    summary: 'Cita actualizada',
    metadata: { fields, scope },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.ok(updated);
});

export const onRequestPut = updateAppointment;
export const onRequestPatch = updateAppointment;

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const { scope } = parseQuery(context.request, scopeQuerySchema);
  const db = getDatabase(context.env);

  const appointment = await findAppointmentById(db, id);
  if (!appointment) throw notFound('La cita solicitada no existe.');

  const patient = await requirePatientAccess(db, actor, appointment.patient_id);
  if (!canManageAppointment(actor, appointment, patient)) {
    throw forbidden('Solo el responsable de la cita, el responsable del paciente o un administrador pueden eliminarla.');
  }

  const result = await deleteAppointmentWithScope(db, {
    appointment,
    scope,
    timeZone: clinicTimeZone(context.env),
  });

  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'appointment',
    entityId: id,
    patientId: appointment.patient_id,
    action: 'deleted',
    summary: 'Cita eliminada',
    metadata: { scope },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.ok(result);
});
