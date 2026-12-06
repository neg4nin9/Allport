import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { validationError } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import { clinicalScope, requirePatientAccess } from '../../../lib/patients';
import { APPOINTMENT_STATUSES, listAppointments } from '../../../lib/appointments';
import {
  clinicTimeZone,
  endOfRangeIso,
  startOfRangeIso,
} from '../../../lib/time';
import {
  dateOrDateTime,
  idParam,
  object,
  oneOf,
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
    status: optional(oneOf(APPOINTMENT_STATUSES)),
    startDate: optional(dateOrDateTime()),
    endDate: optional(dateOrDateTime()),
    ...paginationFields(200, 100),
  }));

  const timeZone = clinicTimeZone(context.env);
  const startDate = query.startDate ? startOfRangeIso(query.startDate, timeZone) : undefined;
  const endDate = query.endDate ? endOfRangeIso(query.endDate, timeZone) : undefined;

  if (startDate !== undefined && endDate !== undefined && Date.parse(startDate) > Date.parse(endDate)) {
    throw validationError([
      { path: 'startDate', message: 'La fecha inicial no puede ser posterior a la final.' },
    ]);
  }

  const result = await listAppointments(db, clinicalScope(actor), {
    patientId,
    status: query.status,
    startDate,
    endDate,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});
