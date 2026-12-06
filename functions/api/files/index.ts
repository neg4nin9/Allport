import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../lib/patients';
import { listPatientFiles, toPublicFile } from '../../lib/files';
import {
  integer,
  object,
  paginationFields,
  parseQuery,
  search,
} from '../../lib/validation';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);

  const query = parseQuery(context.request, object({
    patient_id: integer({ min: 1, coerce: true }).optional(),
    search: search(),
    ...paginationFields(100, 50),
  }));

  const db = getDatabase(context.env);

  // Un filtro por paciente fuera de alcance responde 403/404 en lugar de un
  // listado vacío, igual que el resto de rutas anidadas.
  if (query.patient_id !== undefined) {
    await requirePatientAccess(db, actor, query.patient_id);
  }

  const result = await listPatientFiles(db, scope, {
    patientId: query.patient_id,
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
