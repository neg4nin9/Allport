import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest, forbidden, notFound, validationError } from '../../lib/errors';
import { requireAuth, type AuthUser } from '../../lib/auth';
import { findActiveTherapist } from '../../lib/users';
import { requirePatientAccess } from '../../lib/patients';
import {
  APPOINTMENT_COLOR_PATTERN,
  APPOINTMENT_STATUSES,
  DEFAULT_APPOINTMENT_COLOR,
  assertNoAppointmentOverlap,
  canManageAppointment,
  findAppointmentById,
} from '../../lib/appointments';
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
  string,
} from '../../lib/validation';

const paramsSchema = object({ id: idParam() });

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

/** Resuelve el terapeuta resultante respetando que solo `admin` reasigna. */
async function resolveUpdatedTherapist(
  db: ReturnType<typeof getDatabase>,
  actor: AuthUser,
  current: number | null,
  requested: number | null | undefined,
): Promise<number | null> {
  if (requested === undefined) return current;

  if (actor.role !== 'admin') {
    // Enviar el valor actual es inocuo; cualquier otro es una reasignación.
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
 * `PUT` y `PATCH` comparten semántica: actualización parcial con los valores
 * resultantes validados (rango, color y solapamiento).
 */
const updateAppointment: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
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

  const start = body.start_datetime ?? appointment.start_datetime;
  const end = body.end_datetime ?? appointment.end_datetime;
  if (Date.parse(end) <= Date.parse(start)) {
    throw validationError([
      { path: 'end_datetime', message: 'La fecha de fin debe ser posterior a la de inicio.' },
    ]);
  }

  const status = body.status ?? appointment.status;
  const typeColor = body.type_color === undefined
    ? appointment.type_color
    : (body.type_color ?? DEFAULT_APPOINTMENT_COLOR);

  await assertNoAppointmentOverlap(db, {
    therapistId,
    start,
    end,
    status,
    excludeId: id,
  });

  await db.run(
    `UPDATE appointments
     SET patient_id = ?, therapist_id = ?, title = ?, start_datetime = ?,
         end_datetime = ?, status = ?, type_color = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      patientId,
      therapistId,
      body.title ?? appointment.title,
      start,
      end,
      status,
      typeColor,
      body.notes === undefined ? appointment.notes : body.notes,
      new Date().toISOString(),
      id,
    ],
  );

  const updated = await findAppointmentById(db, id);
  if (!updated) throw new Error('La cita actualizada no se pudo leer.');

  return context.ok(updated);
});

export const onRequestPut = updateAppointment;
export const onRequestPatch = updateAppointment;

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const appointment = await findAppointmentById(db, id);
  if (!appointment) throw notFound('La cita solicitada no existe.');

  const patient = await requirePatientAccess(db, actor, appointment.patient_id);
  if (!canManageAppointment(actor, appointment, patient)) {
    throw forbidden('Solo el responsable de la cita, el responsable del paciente o un administrador pueden eliminarla.');
  }

  await db.run('DELETE FROM appointments WHERE id = ?', [id]);

  return context.deleted(id, 'Cita eliminada correctamente');
});
