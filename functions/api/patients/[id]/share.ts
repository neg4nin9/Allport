import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { badRequest, conflict, validationError } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { findActiveTherapist } from '../../../lib/users';
import {
  auditStatement,
  findPatientShare,
  findTransferById,
  requirePatientOwnerOrAdmin,
} from '../../../lib/patients';
import {
  idParam,
  integer,
  object,
  parseBody,
  parseParams,
} from '../../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../../lib/activity-audit';

const idSchema = object({ id: idParam() });

const shareSchema = object({
  therapist_id: integer({ min: 1 }),
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientOwnerOrAdmin(db, actor, id);
  const body = await parseBody(context.request, shareSchema);

  if (body.therapist_id === patient.therapist_id) {
    throw badRequest('El terapeuta ya es el responsable actual del paciente.');
  }
  if (body.therapist_id === actor.id) {
    throw badRequest('No puedes compartir el paciente contigo mismo.');
  }

  const target = await findActiveTherapist(db, body.therapist_id);
  if (!target) {
    throw validationError([
      { path: 'therapist_id', message: 'El destinatario debe ser un terapeuta activo.' },
    ]);
  }

  if (await findPatientShare(db, id, body.therapist_id)) {
    throw conflict('El paciente ya está compartido con ese terapeuta.');
  }

  const now = new Date().toISOString();
  let transferId: number;
  try {
    const results = await db.transaction([
      {
        sql: `INSERT INTO patient_shares (patient_id, therapist_id, granted_by, created_at)
              VALUES (?, ?, ?, ?)`,
        params: [id, body.therapist_id, actor.id, now],
      },
      auditStatement({
        patientId: id,
        fromTherapistId: patient.therapist_id,
        toTherapistId: body.therapist_id,
        action: 'share',
        actorId: actor.id,
        createdAt: now,
      }),
    ]);
    transferId = Number(results[1]?.meta.last_row_id);
  } catch (error) {
    if (isShareUniqueViolation(error)) {
      throw conflict('El paciente ya está compartido con ese terapeuta.');
    }
    throw error;
  }

  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'share',
    entityId: body.therapist_id,
    patientId: id,
    action: 'shared',
    summary: 'Acceso al paciente compartido',
    metadata: { shared_with_user_id: body.therapist_id },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
    createdAt: now,
  });

  const [share, transfer] = await Promise.all([
    findPatientShare(db, id, body.therapist_id),
    findTransferById(db, transferId),
  ]);
  if (!share || !transfer) throw new Error('El acceso compartido no se pudo leer.');

  return context.created({
    message: 'Acceso compartido correctamente',
    share,
    transfer,
  });
});

function isShareUniqueViolation(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /UNIQUE constraint failed: patient_shares/i.test(message);
}
