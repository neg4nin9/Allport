import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { requireAuth } from '../../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../../lib/patients';
import { listPatientFiles, toPublicFile } from '../../../lib/files';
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

  // 403 si existe pero está fuera de alcance; 404 si no existe.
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
