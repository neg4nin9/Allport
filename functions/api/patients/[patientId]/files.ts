import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { badRequest } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../../lib/patients';
import {
  listPatientFiles,
  readMultipartForm,
  storePatientFile,
  toPublicFile,
  uploadedFileFromForm,
} from '../../../lib/files';
import {
  idParam,
  object,
  paginationFields,
  parseParams,
  parseQuery,
  search,
} from '../../../lib/validation';

const paramsSchema = object({ patientId: idParam() });

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, actor, patientId);

  const query = parseQuery(context.request, object({
    search: search(),
    ...paginationFields(100, 50),
  }));

  const result = await listPatientFiles(db, clinicalScope(actor), {
    patientId,
    search: query.search,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(
    result.data.map((file) => toPublicFile(file, actor)),
    result.total,
    query.limit,
    query.offset,
  );
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  await requirePatientAccess(db, actor, patientId);

  const form = await readMultipartForm(context.request);
  const declaredPatient = form.get('patient_id');
  if (
    declaredPatient !== null &&
    (typeof declaredPatient !== 'string' || Number(declaredPatient) !== patientId)
  ) {
    throw badRequest('El patient_id del formulario debe coincidir con el de la ruta.');
  }

  const file = uploadedFileFromForm(form);
  const row = await storePatientFile(db, context.env, actor, patientId, file);

  return context.created(toPublicFile(row, actor));
});
