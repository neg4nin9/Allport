import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../lib/patients';
import {
  patientIdFromForm,
  readMultipartForm,
  storePatientFile,
  toPublicFile,
  uploadedFileFromForm,
} from '../../lib/files';

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  // 403 inmediato para asistentes sin tutor, antes de leer datos clínicos.
  clinicalScope(actor);

  const form = await readMultipartForm(context.request);
  const patientId = patientIdFromForm(form);
  const file = uploadedFileFromForm(form);

  const db = getDatabase(context.env);
  await requirePatientAccess(db, actor, patientId);

  const row = await storePatientFile(db, context.env, actor, patientId, file);
  return context.created(toPublicFile(row, actor));
});
