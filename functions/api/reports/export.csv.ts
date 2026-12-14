import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { clinicalScope } from '../../lib/patients';
import { adherencePatients, attendanceSummary } from '../../lib/reports';
import { csvResponse, enforceTherapistScope, reportFilters } from './_shared';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const scope = clinicalScope(user);
  const filters = reportFilters(context);
  enforceTherapistScope(user, filters.therapistId);
  const db = getDatabase(context.env);
  const [attendance, patients] = await Promise.all([
    attendanceSummary(db, scope, filters),
    adherencePatients(db, scope, filters.therapistId, filters.timeZone),
  ]);
  const rows: unknown[][] = [
    ['Indicador', 'Valor'],
    ['Citas programadas', attendance.scheduled],
    ['Completadas', attendance.completed],
    ['Canceladas', attendance.cancelled],
    ['Ausencias', attendance.no_show],
    ['Tasa de asistencia', `${(attendance.attendance_rate * 100).toFixed(1)}%`],
    [],
    ['ID paciente', 'Nombre', 'Última sesión', 'Frecuencia configurada (semanas)'],
    ...patients.map((patient) => [patient.id, `${patient.first_name} ${patient.last_name}`, patient.last_session ?? '', patient.session_frequency_weeks ?? '']),
  ];
  return csvResponse(context, rows, 'reporte-clinico.csv');
});
