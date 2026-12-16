import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { notFound } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { requirePatientAccess } from '../../../lib/patients';
import {
  APPOINTMENT_STATUSES,
  findAppointmentById,
} from '../../../lib/appointments';
import {
  idParam,
  object,
  oneOf,
  parseBody,
  parseParams,
} from '../../../lib/validation';

const paramsSchema = object({ id: idParam() });

const statusSchema = object({
  status: oneOf(APPOINTMENT_STATUSES),
});

export const onRequestPatch: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const appointment = await findAppointmentById(db, id);
  if (!appointment) throw notFound('La cita solicitada no existe.');

  await requirePatientAccess(db, actor, appointment.patient_id);

  const body = await parseBody(context.request, statusSchema);

  await db.run(
    `UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?`,
    [body.status, new Date().toISOString(), id],
  );

  const updated = await findAppointmentById(db, id);
  if (!updated) throw new Error('La cita actualizada no se pudo leer.');

  return context.ok(updated);
});
