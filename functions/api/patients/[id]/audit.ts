import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { requireAuth } from '../../../lib/auth';
import {
  listPatientAuditLog,
  PATIENT_AUDIT_ACTIONS,
} from '../../../lib/audit';
import { requirePatientOwnerOrAdmin } from '../../../lib/patients';
import {
  idParam,
  integer,
  object,
  oneOf,
  optional,
  parseParams,
  parseQuery,
} from '../../../lib/validation';

const idSchema = object({ id: idParam() });

const auditQuerySchema = object({
  action: optional(oneOf(PATIENT_AUDIT_ACTIONS)),
  page: integer({ min: 1, coerce: true }).default(1),
  limit: integer({ min: 1, max: 100, coerce: true }).default(20),
  offset: integer({ min: 0, coerce: true }).optional(),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);

  await requirePatientOwnerOrAdmin(db, actor, id);

  const query = parseQuery(context.request, auditQuerySchema);
  const result = await listPatientAuditLog(db, id, {
    action: query.action,
    page: query.page,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.items, result.total, result.limit, result.offset);
});
