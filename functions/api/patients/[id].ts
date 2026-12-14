import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import {
  badRequest,
  notFound,
  serviceUnavailable,
  validationError,
  type ValidationIssue,
} from '../../lib/errors';
import { requireAdmin, requireAuth } from '../../lib/auth';
import {
  buildPatientAuditStatements,
  buildPatientDiffAuditEntries,
} from '../../lib/audit';
import {
  findPatientById,
  isSessionOverdue,
  requirePatientOwnerOrAdmin,
  requirePatientAccess,
} from '../../lib/patients';
import {
  boolean,
  dateOnly,
  email,
  idParam,
  integer,
  nullable,
  object,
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

const idSchema = object({ id: idParam() });

const updatePatientSchema = object({
  first_name: string({ trim: true, min: 1, max: 100 }).optional(),
  last_name: string({ trim: true, min: 1, max: 100 }).optional(),
  dob: nullable(optional(dateOnly())),
  phone: nullable(optional(string({ trim: true, min: 1, max: 40 }))),
  email: nullable(optional(email())),
  emergency_contact_name: nullable(optional(string({ trim: true, min: 1, max: 150 }))),
  emergency_contact_phone: nullable(optional(string({ trim: true, min: 1, max: 40 }))),
  medical_history: nullable(optional(string({ trim: true, min: 1, max: 10_000 }))),
  session_frequency_weeks: nullable(optional(integer({ min: 1, max: 52 }))),
  // Se detecta para rechazarlo: el responsable solo cambia con /transfer.
  therapist_id: nullable(optional(integer({ min: 1 }))),
});

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const patient = await requirePatientAccess(db, actor, id);
  const overdue_session = await isSessionOverdue(db, id, patient.session_frequency_weeks);
  return context.ok({ ...patient, overdue_session });
});

export const onRequestPut: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  const existing = await requirePatientAccess(db, actor, id);
  const body = await parseBody(context.request, updatePatientSchema);

  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }
  if (body.therapist_id !== undefined) {
    throw badRequest('El responsable del paciente solo cambia mediante la transferencia.');
  }

  const issues: ValidationIssue[] = [];
  if (body.dob && body.dob > todayIsoDate()) {
    issues.push({ path: 'dob', message: 'La fecha de nacimiento no puede ser futura.' });
  }
  if (issues.length > 0) throw validationError(issues);

  const nextValues = {
    first_name: body.first_name ?? existing.first_name,
    last_name: body.last_name ?? existing.last_name,
    dob: body.dob === undefined ? existing.dob : body.dob,
    phone: body.phone === undefined ? existing.phone : body.phone,
    email: body.email === undefined ? existing.email : body.email,
    emergency_contact_name:
      body.emergency_contact_name === undefined
        ? existing.emergency_contact_name
        : body.emergency_contact_name,
    emergency_contact_phone:
      body.emergency_contact_phone === undefined
        ? existing.emergency_contact_phone
        : body.emergency_contact_phone,
    medical_history:
      body.medical_history === undefined ? existing.medical_history : body.medical_history,
    session_frequency_weeks:
      body.session_frequency_weeks === undefined
        ? existing.session_frequency_weeks
        : body.session_frequency_weeks,
  };

  const now = new Date().toISOString();
  const auditEntries = buildPatientDiffAuditEntries(existing, nextValues, actor.id, now);

  await context.env.DB.batch([
    context.env.DB
      .prepare(
        `UPDATE patients
         SET first_name = ?, last_name = ?, dob = ?, phone = ?, email = ?,
             emergency_contact_name = ?, emergency_contact_phone = ?, medical_history = ?,
             session_frequency_weeks = ?
         WHERE id = ?`,
      )
      .bind(
        nextValues.first_name,
        nextValues.last_name,
        nextValues.dob,
        nextValues.phone,
        nextValues.email,
        nextValues.emergency_contact_name,
        nextValues.emergency_contact_phone,
        nextValues.medical_history,
        nextValues.session_frequency_weeks,
        id,
      ),
    ...buildPatientAuditStatements(context.env.DB, auditEntries),
  ]);
  const fields = changedFieldNames(
    existing as unknown as Record<string, unknown>,
    nextValues as unknown as Record<string, unknown>,
    ['first_name', 'last_name', 'dob', 'phone', 'email', 'emergency_contact_name', 'emergency_contact_phone', 'medical_history', 'session_frequency_weeks'],
  );
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'patient',
    entityId: id,
    patientId: id,
    action: 'updated',
    summary: 'Ficha de paciente actualizada',
    metadata: { fields },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  const updated = await findPatientById(db, id);
  if (!updated) throw new Error('El paciente actualizado no se pudo leer.');

  const overdue_session = await isSessionOverdue(db, id, updated.session_frequency_weeks);
  return context.ok({ ...updated, overdue_session });
});

const deleteQuerySchema = object({
  // La eliminación física solo se ejecuta desde la papelera con este paso
  // explícito. Sin el parámetro, DELETE archiva.
  permanent: boolean({ coerce: true }).default(false),
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const query = parseQuery(context.request, deleteQuerySchema);
  const db = getDatabase(context.env);

  if (query.permanent) requireAdmin(actor);
  const patient = query.permanent
    ? await findPatientById(db, id)
    : await requirePatientOwnerOrAdmin(db, actor, id);
  if (!patient) throw notFound('El paciente solicitado no existe.');

  if (!query.permanent) {
    if (patient.status === 'archived') {
      return context.ok({
        message: 'El paciente ya está archivado.',
        id,
        patient,
      });
    }

    const now = new Date().toISOString();
    await context.env.DB.batch([
      context.env.DB.prepare("UPDATE patients SET status = 'archived' WHERE id = ?").bind(id),
      ...buildPatientAuditStatements(context.env.DB, [
        {
          patientId: id,
          userId: actor.id,
          action: 'archived',
          field: 'status',
          oldValue: 'active',
          newValue: 'archived',
          createdAt: now,
        },
      ]),
    ]);
    await recordActivityAudit(db, {
      actorId: actor.id,
      actorRole: actor.role,
      entityType: 'patient',
      entityId: id,
      patientId: id,
      action: 'archived',
      summary: 'Paciente archivado',
      ipAddress: requestIpAddress(context.request),
      userAgent: requestUserAgent(context.request),
    });
    const archived = await findPatientById(db, id);
    if (!archived) throw new Error('El paciente archivado no se pudo leer.');

    return context.ok({
      message: 'Paciente archivado correctamente',
      id,
      patient: archived,
    });
  }

  // Eliminación física: solo desde la papelera.
  if (patient.status !== 'archived') {
    throw badRequest('Solo se pueden eliminar definitivamente pacientes archivados.');
  }

  // Los binarios se eliminan antes de confirmar el borrado en D1 (contrato
  // 5.5 y 9.11). Si R2 falla, la fila D1 se conserva y se devuelve 503.
  const files = await db.all<{ object_key: string }>(
    'SELECT object_key FROM patient_files WHERE patient_id = ?',
    [id],
  );
  try {
    for (const file of files) {
      await context.env.FILES.delete(file.object_key);
    }
  } catch {
    throw serviceUnavailable(
      'No se pudieron eliminar los archivos del paciente. La operación no se completó.',
    );
  }

  await db.run('DELETE FROM patients WHERE id = ?', [id]);
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'patient',
    entityId: id,
    patientId: id,
    action: 'deleted',
    summary: 'Paciente eliminado definitivamente',
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.deleted(id, 'Paciente eliminado definitivamente');
});
