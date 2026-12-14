import { withApi } from '../../../../lib/http';
import { getDatabase } from '../../../../lib/db';
import { notFound } from '../../../../lib/errors';
import { requireAuth } from '../../../../lib/auth';
import {
  auditStatement,
  findPatientShare,
  requirePatientOwnerOrAdmin,
} from '../../../../lib/patients';
import { idParam, object, parseParams } from '../../../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../../../lib/activity-audit';

const paramsSchema = object({
  id: idParam(),
  therapistId: idParam(),
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id, therapistId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientOwnerOrAdmin(db, actor, id);
  const share = await findPatientShare(db, id, therapistId);
  if (!share) throw notFound('El acceso compartido indicado no existe.');

  const now = new Date().toISOString();
  await db.transaction([
    {
      sql: 'DELETE FROM patient_shares WHERE patient_id = ? AND therapist_id = ?',
      params: [id, therapistId],
    },
    auditStatement({
      patientId: id,
      fromTherapistId: patient.therapist_id,
      toTherapistId: therapistId,
      action: 'revoke',
      actorId: actor.id,
      createdAt: now,
    }),
  ]);

  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'share',
    entityId: therapistId,
    patientId: id,
    action: 'revoked',
    summary: 'Acceso compartido revocado',
    metadata: { revoked_user_id: therapistId },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
    createdAt: now,
  });

  return context.ok({
    message: 'Acceso revocado correctamente',
    patient_id: id,
    therapist_id: therapistId,
  });
});
