/**
 * Dashboard (Fase 11).
 *
 * Concentra las consultas del contrato (`docs/api-contract.md`, sección 11):
 *
 *   - todas las cifras se calculan sobre el mismo alcance clínico que el resto
 *     de módulos (`clinicalScope` en `functions/lib/patients.ts`), por lo que
 *     un admin ve todo, un terapeuta lo propio y compartido, y un asistente lo
 *     de su tutor (o `403` si no tiene tutor);
 *   - el concepto de "hoy" usa `CLINIC_TIMEZONE`, no la zona del servidor;
 *   - `recentPatients` cuenta altas en las últimas 7×24 h;
 *   - las citas del día se incluyen con cualquier estado y se ordenan por
 *     `start_datetime ASC, id ASC`.
 *
 * Las condiciones de acceso se aplican en SQL para que `COUNT(*)` nunca sume
 * registros fuera del alcance visible del usuario.
 */

import type { Database } from './db';
import type { ClinicalScope } from './patients';
import { patientAccessCondition } from './patients';
import type { AppointmentStatus } from './appointments';
import { clinicDayEndIso, clinicDayStartIso, clinicToday } from './time';

/** Ventana de "pacientes recientes" exigida por el contrato: 7 días. */
export const RECENT_PATIENTS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface DashboardStats {
  totalPatients: number;
  todayAppointments: number;
  pendingAppointments: number;
  totalSessions: number;
  recentPatients: number;
}

export interface TodayAppointment {
  id: number;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  type_color: string;
  patient_name: string;
  patient_id: number;
}

/**
 * Conteos del dashboard. `now` permite fijar el instante en pruebas; en
 * producción se omite y se usa el reloj del entorno.
 */
export async function getDashboardStats(
  db: Database,
  scope: ClinicalScope,
  timeZone: string,
  now: Date = new Date(),
): Promise<DashboardStats> {
  const today = clinicToday(timeZone, now);
  const dayStart = clinicDayStartIso(today, timeZone);
  const dayEnd = clinicDayEndIso(today, timeZone);
  const recentCutoff = new Date(now.getTime() - RECENT_PATIENTS_WINDOW_MS).toISOString();

  const access = patientAccessCondition(scope);
  const patientScope = access.sql;
  const patientScopeParams = [...access.params];

  const [patients, todayAppointments, pendingAppointments, sessions, recentPatients] =
    await Promise.all([
      db.first<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM patients p
         WHERE ${patientScope}`,
        patientScopeParams,
      ),
      db.first<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         WHERE ${patientScope}
           AND a.start_datetime >= ?
           AND a.start_datetime <= ?`,
        [...patientScopeParams, dayStart, dayEnd],
      ),
      db.first<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         WHERE ${patientScope}
           AND a.status = 'pending'
           AND a.start_datetime >= ?`,
        [...patientScopeParams, dayStart],
      ),
      db.first<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM sessions s
         JOIN patients p ON p.id = s.patient_id
         WHERE ${patientScope}`,
        patientScopeParams,
      ),
      db.first<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM patients p
         WHERE ${patientScope}
           AND p.created_at >= ?`,
        [...patientScopeParams, recentCutoff],
      ),
    ]);

  return {
    totalPatients: Number(patients?.total ?? 0),
    todayAppointments: Number(todayAppointments?.total ?? 0),
    pendingAppointments: Number(pendingAppointments?.total ?? 0),
    totalSessions: Number(sessions?.total ?? 0),
    recentPatients: Number(recentPatients?.total ?? 0),
  };
}

export interface TherapistWorkload {
  therapist_id: number;
  therapist_name: string;
  active_patients: number;
  sessions_this_month: number;
  overdue_patients: number;
}

/**
 * Carga de trabajo por terapeuta (Fase 9, solo admin).
 * Devuelve pacientes activos, sesiones del mes en curso y pacientes con
 * alerta de frecuencia para cada terapeuta activo.
 */
export async function getWorkloadStats(
  db: Database,
  timeZone: string,
  now: Date = new Date(),
): Promise<TherapistWorkload[]> {
  const today = clinicToday(timeZone, now);
  // Primer día del mes actual
  const monthStart = today.slice(0, 8) + '01';
  const monthStartIso = clinicDayStartIso(monthStart, timeZone);
  // Primer día del mes siguiente
  const [y, m] = monthStart.split('-').map(Number);
  const nextMonthStart = m === 12
    ? `${y + 1}-01-01`
    : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const monthEndIso = clinicDayStartIso(nextMonthStart, timeZone);

  const therapists = await db.all<{ id: number; full_name: string }>(
    `SELECT id, full_name FROM users WHERE role = 'therapist' AND is_active = 1 ORDER BY full_name ASC`,
    [],
  );

  const results: TherapistWorkload[] = await Promise.all(
    therapists.map(async (t) => {
      const [activeRow, sessionsRow, overdueRows] = await Promise.all([
        db.first<{ total: number }>(
          `SELECT COUNT(*) AS total FROM patients WHERE therapist_id = ? AND status = 'active'`,
          [t.id],
        ),
        db.first<{ total: number }>(
          `SELECT COUNT(*) AS total
           FROM sessions s
           JOIN patients p ON p.id = s.patient_id
           WHERE p.therapist_id = ?
             AND s.session_date >= ?
             AND s.session_date < ?`,
          [t.id, monthStartIso, monthEndIso],
        ),
        db.all<{ session_frequency_weeks: number; last_session: string | null }>(
          `SELECT p.session_frequency_weeks,
                  (SELECT s.session_date
                   FROM sessions s
                   WHERE s.patient_id = p.id
                   ORDER BY s.session_date DESC
                   LIMIT 1) AS last_session
           FROM patients p
           WHERE p.therapist_id = ? AND p.status = 'active'
             AND p.session_frequency_weeks IS NOT NULL`,
          [t.id],
        ),
      ]);

      // Calcular pacientes con sesión vencida
      let overdueCount = 0;
      for (const p of overdueRows) {
        if (!p.last_session) continue;
        const thresholdMs = p.session_frequency_weeks * 7 * 24 * 60 * 60 * 1000;
        if (Date.now() - new Date(p.last_session).getTime() > thresholdMs) {
          overdueCount++;
        }
      }

      return {
        therapist_id: t.id,
        therapist_name: t.full_name,
        active_patients: Number(activeRow?.total ?? 0),
        sessions_this_month: Number(sessionsRow?.total ?? 0),
        overdue_patients: overdueCount,
      };
    }),
  );

  return results;
}

/** Citas del día actual en la zona clínica, cualquier estado, en orden. */
export async function listTodayAppointments(
  db: Database,
  scope: ClinicalScope,
  timeZone: string,
  now: Date = new Date(),
): Promise<TodayAppointment[]> {
  const today = clinicToday(timeZone, now);
  const dayStart = clinicDayStartIso(today, timeZone);
  const dayEnd = clinicDayEndIso(today, timeZone);

  const access = patientAccessCondition(scope);

  return db.all<TodayAppointment>(
    `SELECT a.id, a.title, a.start_datetime, a.end_datetime, a.status,
            a.type_color, a.patient_id,
            p.first_name || ' ' || p.last_name AS patient_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE ${access.sql}
       AND a.start_datetime >= ?
       AND a.start_datetime <= ?
     ORDER BY a.start_datetime ASC, a.id ASC`,
    [...access.params, dayStart, dayEnd],
  );
}
