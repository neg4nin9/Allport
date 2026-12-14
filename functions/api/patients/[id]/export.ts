import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { requireAuth } from '../../../lib/auth';
import { requirePatientOwnerOrAdmin } from '../../../lib/patients';
import { idParam, object, parseParams } from '../../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../../lib/activity-audit';

const idSchema = object({ id: idParam() });

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientOwnerOrAdmin(db, actor, id);

  const [responsible, sessions, appointments, quickNotes, goals, files, audit] =
    await Promise.all([
      db.first<{ id: number; full_name: string; email: string }>(
        'SELECT id, full_name, email FROM users WHERE id = ?',
        [patient.therapist_id],
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, session_date, subjective, objective, assessment, plan,
                general_notes, therapist_id, created_at
         FROM sessions WHERE patient_id = ? ORDER BY session_date DESC, id DESC`,
        [id],
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, title, start_datetime, end_datetime, status, notes,
                therapist_id, created_at
         FROM appointments WHERE patient_id = ? ORDER BY start_datetime ASC, id ASC`,
        [id],
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, content, category_tag, created_at, updated_at
         FROM quick_notes WHERE patient_id = ? ORDER BY created_at DESC, id DESC`,
        [id],
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, title, description, status, target_date, created_at, updated_at
         FROM therapeutic_goals WHERE patient_id = ? ORDER BY created_at DESC, id DESC`,
        [id],
      ),
      db.all<Record<string, unknown>>(
        `SELECT id, original_name, mime_type, size, created_at
         FROM patient_files WHERE patient_id = ? ORDER BY created_at DESC, id DESC`,
        [id],
      ),
      db.all<Record<string, unknown>>(
        `SELECT l.id, l.action, l.field, l.old_value, l.new_value, l.created_at,
                u.full_name AS user_name, u.email AS user_email
         FROM patient_audit_log l
         LEFT JOIN users u ON u.id = l.user_id
         WHERE l.patient_id = ? ORDER BY l.created_at DESC, l.id DESC`,
        [id],
      ),
    ]);

  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'patient',
    entityId: id,
    patientId: id,
    action: 'exported',
    summary: 'Exportación de ficha clínica',
    metadata: {
      sections: ['patient', 'sessions', 'appointments', 'quick_notes', 'goals', 'files', 'audit'],
    },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.ok({
    patient,
    responsible: responsible ?? null,
    sessions,
    appointments,
    quick_notes: quickNotes,
    goals,
    files,
    audit,
  });
});
