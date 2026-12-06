import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { notFound, forbidden } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import { requirePatientAccess } from '../../lib/patients';
import {
  canDeleteFile,
  deletePatientFile,
  findPatientFileById,
  toPublicFile,
} from '../../lib/files';
import { idParam, object, parseParams } from '../../lib/validation';

const paramsSchema = object({ id: idParam() });

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const file = await findPatientFileById(db, id);
  if (!file) throw notFound('El archivo solicitado no existe.');

  // Distingue 403 (paciente fuera de alcance) de 404 (archivo inexistente).
  await requirePatientAccess(db, actor, file.patient_id);

  return context.ok(toPublicFile(file, actor));
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const file = await findPatientFileById(db, id);
  if (!file) throw notFound('El archivo solicitado no existe.');

  const patient = await requirePatientAccess(db, actor, file.patient_id);
  if (!canDeleteFile(actor, patient, file)) {
    throw forbidden(
      'Solo quien subió el archivo, el responsable del paciente o un administrador pueden eliminarlo.',
    );
  }

  await deletePatientFile(db, context.env, file);

  return context.deleted(id, 'Archivo eliminado correctamente');
});
