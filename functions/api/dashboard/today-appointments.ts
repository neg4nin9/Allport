import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope } from '../../lib/patients';
import { listTodayAppointments } from '../../lib/dashboard';
import { clinicTimeZone } from '../../lib/time';

/**
 * `GET /api/dashboard/today-appointments` (contrato, sección 11.2).
 * Incluye todas las citas del día con cualquier estado, en orden cronológico.
 */
export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const scope = clinicalScope(actor);
  const db = getDatabase(context.env);
  const timeZone = clinicTimeZone(context.env);

  const appointments = await listTodayAppointments(db, scope, timeZone);
  return context.ok({ appointments });
});
