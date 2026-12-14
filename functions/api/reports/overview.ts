import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope } from '../../lib/patients';
import { attendanceSummary, goalsSummary, therapistWorkload } from '../../lib/reports';
import { enforceTherapistScope, reportFilters } from './_shared';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const scope = clinicalScope(user);
  const filters = reportFilters(context);
  enforceTherapistScope(user, filters.therapistId);
  const db = getDatabase(context.env);
  const [attendance, goals, workload] = await Promise.all([
    attendanceSummary(db, scope, filters),
    goalsSummary(db, scope, filters.therapistId),
    user.role === 'admin' ? therapistWorkload(db, filters) : Promise.resolve([]),
  ]);
  return context.ok({ attendance, goals, workload });
});
