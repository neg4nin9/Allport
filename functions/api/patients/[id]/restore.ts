import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { badRequest, forbidden, notFound } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { buildPatientAuditStatements } from '../../../lib/audit';
import { findPatientById } from '../../../lib/patients';
import { idParam, object, parseParams } from '../../../lib/validation';

const idSchema = object({ id: idParam() });

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const patient = await findPatientById(db, id);
  if (!patient) throw notFound('El paciente solicitado no existe.');

  // Restaurar: el admin puede con cualquiera; el terapeuta solo con los
  // pacientes de los que sigue siendo responsable.
  const isResponsibleTherapist =
    actor.role === 'therapist' && patient.therapist_id === actor.id;
  if (actor.role !== 'admin' && !isResponsibleTherapist) {
    throw forbidden('Solo el responsable del paciente o un administrador puede restaurarlo.');
  }

  if (patient.status !== 'archived') {
    throw badRequest('El paciente no está archivado.');
  }

  const now = new Date().toISOString();
  await context.env.DB.batch([
    context.env.DB.prepare("UPDATE patients SET status = 'active' WHERE id = ?").bind(id),
    ...buildPatientAuditStatements(context.env.DB, [
      {
        patientId: id,
        userId: actor.id,
        action: 'restored',
        field: 'status',
        oldValue: 'archived',
        newValue: 'active',
        createdAt: now,
      },
    ]),
  ]);
  const restored = await findPatientById(db, id);
  if (!restored) throw new Error('El paciente restaurado no se pudo leer.');

  return context.ok({
    message: 'Paciente restaurado correctamente',
    patient: restored,
  });
});
