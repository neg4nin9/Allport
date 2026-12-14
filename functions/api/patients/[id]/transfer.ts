import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { badRequest, validationError } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { findActiveTherapist } from '../../../lib/users';
import {
  auditStatement,
  findPatientById,
  findTransferById,
  requirePatientOwnerOrAdmin,
} from '../../../lib/patients';
import {
  idParam,
  integer,
  object,
  optional,
  parseBody,
  parseParams,
  string,
} from '../../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../../lib/activity-audit';

const idSchema = object({ id: idParam() });

const transferSchema = object({
  therapist_id: integer({ min: 1 }),
  handover_notes: optional(string({ max: 5000, trim: true, allowEmpty: true })),
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientOwnerOrAdmin(db, actor, id);
  const body = await parseBody(context.request, transferSchema);

  if (body.therapist_id === patient.therapist_id) {
    throw badRequest('El terapeuta indicado ya es el responsable actual del paciente.');
  }

  const target = await findActiveTherapist(db, body.therapist_id);
  if (!target) {
    throw validationError([
      { path: 'therapist_id', message: 'El nuevo responsable debe ser un terapeuta activo.' },
    ]);
  }

  const now = new Date().toISOString();
  const results = await db.transaction([
    {
      sql: 'UPDATE patients SET therapist_id = ? WHERE id = ?',
      params: [body.therapist_id, id],
    },
    {
      sql: 'DELETE FROM patient_shares WHERE patient_id = ? AND therapist_id = ?',
      params: [id, body.therapist_id],
    },
    auditStatement({
      patientId: id,
      fromTherapistId: patient.therapist_id,
      toTherapistId: body.therapist_id,
      action: 'transfer',
      actorId: actor.id,
      handoverNotes: body.handover_notes,
      createdAt: now,
    }),
    {
      sql: `INSERT INTO patient_audit_log
              (patient_id, user_id, action, field, old_value, new_value, created_at)
            VALUES (?, ?, 'transfer', ?, NULL, ?, ?)`,
      params: [
        id,
        actor.id,
        body.handover_notes ? 'handover_notes' : null,
        body.handover_notes ?? null,
        now,
      ],
    },
  ]);

  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'share',
    entityId: body.therapist_id,
    patientId: id,
    action: 'transferred',
    summary: 'Responsabilidad del paciente transferida',
    metadata: { to_user_id: body.therapist_id },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
    createdAt: now,
  });

  const transferId = Number(results[2]?.meta.last_row_id);
  const [updated, transfer] = await Promise.all([
    findPatientById(db, id),
    findTransferById(db, transferId),
  ]);
  if (!updated || !transfer) throw new Error('La transferencia no se pudo leer.');

  return context.ok({
    message: 'Paciente transferido correctamente',
    patient: updated,
    transfer,
  });
});
