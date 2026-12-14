import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope } from '../../lib/patients';
import { adherencePatients } from '../../lib/reports';
import { enforceTherapistScope, reportFilters } from './_shared';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const filters = reportFilters(context);
  enforceTherapistScope(user, filters.therapistId);
  const data = await adherencePatients(getDatabase(context.env), clinicalScope(user), filters.therapistId, filters.timeZone);
  return context.ok({ data });
});
