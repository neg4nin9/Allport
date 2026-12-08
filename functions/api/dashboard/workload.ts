import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth, requireAdmin } from '../../lib/auth';
import { clinicTimeZone } from '../../lib/time';
import { getWorkloadStats } from '../../lib/dashboard';

/**
 * `GET /api/dashboard/workload` (Fase 9, solo admin).
 * Devuelve por terapeuta: pacientes activos, sesiones del mes y pacientes
 * con alerta de frecuencia.
 */
export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  requireAdmin(actor);
  const db = getDatabase(context.env);
  const timeZone = clinicTimeZone(context.env);

  const workload = await getWorkloadStats(db, timeZone);
  return context.ok({ workload });
});
