import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope } from '../../lib/patients';
import { attendanceTimeline } from '../../lib/reports';
import { enforceTherapistScope, reportFilters } from './_shared';
import { badRequest } from '../../lib/errors';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const filters = reportFilters(context);
  enforceTherapistScope(user, filters.therapistId);
  const groupBy = new URL(context.request.url).searchParams.get('groupBy') ?? 'week';
  if (groupBy !== 'week' && groupBy !== 'month') throw badRequest('groupBy debe ser week o month.');
  const data = await attendanceTimeline(getDatabase(context.env), clinicalScope(user), filters, groupBy);
  return context.ok({ data, groupBy });
});
