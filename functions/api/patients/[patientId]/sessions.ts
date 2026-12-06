import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { validationError } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../../lib/patients';
import { listSessions } from '../../../lib/sessions';
import {
  clinicTimeZone,
  endOfRangeIso,
  startOfRangeIso,
} from '../../../lib/time';
import {
  dateOrDateTime,
  idParam,
  integer,
  object,
  optional,
  paginationFields,
  parseParams,
  parseQuery,
} from '../../../lib/validation';

const paramsSchema = object({ patientId: idParam() });

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { patientId } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  // 403 si existe pero está fuera de alcance; 404 si no existe.
  await requirePatientAccess(db, actor, patientId);

  const query = parseQuery(context.request, object({
    therapist_id: integer({ min: 1, coerce: true }).optional(),
    from_date: optional(dateOrDateTime()),
    to_date: optional(dateOrDateTime()),
    ...paginationFields(100, 50),
  }));

  const timeZone = clinicTimeZone(context.env);
  const fromDate = query.from_date ? startOfRangeIso(query.from_date, timeZone) : undefined;
  const toDate = query.to_date ? endOfRangeIso(query.to_date, timeZone) : undefined;

  if (fromDate !== undefined && toDate !== undefined && Date.parse(fromDate) > Date.parse(toDate)) {
    throw validationError([
      { path: 'from_date', message: 'La fecha inicial no puede ser posterior a la final.' },
    ]);
  }

  const result = await listSessions(db, clinicalScope(actor), {
    patientId,
    therapistId: query.therapist_id,
    fromDate,
    toDate,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});
