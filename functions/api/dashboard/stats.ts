import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope } from '../../lib/patients';
import { getDashboardStats } from '../../lib/dashboard';
import { clinicTimeZone } from '../../lib/time';

/**
 * `GET /api/dashboard/stats` (contrato, sección 11.1).
 * `clinicalScope` devuelve 403 para asistentes sin tutor antes de leer datos.
 */
export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);
  const db = getDatabase(context.env);
  const timeZone = clinicTimeZone(context.env);

  const stats = await getDashboardStats(db, scope, timeZone);
  return context.ok(stats);
});
