/**
 * Citas y agenda (Fase 7).
 *
 * Concentra el acceso a la tabla `appointments` y las reglas del contrato
 * (`docs/api-contract.md`, secciones 2.2 y 7):
 *
 *   - leer/crear/editar: cualquier rol con alcance clínico sobre el paciente;
 *   - editar `therapist_id`: solo `admin` puede reasignarlo;
 *   - eliminar: responsable de la cita, responsable del paciente o `admin`;
 *   - solapamiento: para un mismo terapeuta, una cita activa no puede cruzar
 *     el intervalo `[start, end)` de otra cita activa.
 *
 * El listado aplica la condición de acceso del paciente en SQL, de modo que
 * `total` ya viene filtrado y nunca se cuentan citas fuera de alcance.
 */

import type { Database } from './db';
import type { AuthUser } from './auth';
import type { ClinicalScope, PatientRow } from './patients';
import { patientAccessCondition } from './patients';
import { conflict } from './errors';

export const DEFAULT_APPOINTMENT_COLOR = '#3B82F6';

/** `#RGB` o `#RRGGBB`, tal como exige el contrato. */
export const APPOINTMENT_COLOR_PATTERN = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

export const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/** Estados que bloquean el horario de un terapeuta. */
export const ACTIVE_APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  'pending',
  'confirmed',
  'completed',
];

/** Forma pública de cita (contrato, sección 7). */
export interface AppointmentRow {
  id: number;
  patient_id: number;
  therapist_id: number | null;
  title: string;
  start_datetime: string;
  end_datetime: string;
  status: AppointmentStatus;
  type_color: string;
  notes: string | null;
  created_at: string;
  patient_first_name: string;
  patient_last_name: string;
  patient_phone: string | null;
  patient_email: string | null;
  therapist_name: string | null;
}

export const APPOINTMENT_SELECT = `
  SELECT a.id, a.patient_id, a.therapist_id, a.title, a.start_datetime,
         a.end_datetime, a.status, a.type_color, a.notes, a.created_at,
         p.first_name AS patient_first_name,
         p.last_name AS patient_last_name,
         p.phone AS patient_phone,
         p.email AS patient_email,
         u.full_name AS therapist_name
  FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  LEFT JOIN users u ON u.id = a.therapist_id
`;

export interface AppointmentFilters {
  patientId?: number;
  therapistId?: number;
  status?: AppointmentStatus;
  /** Instante UTC ya normalizado; comparación inclusiva sobre el inicio. */
  startDate?: string;
  /** Instante UTC ya normalizado; comparación inclusiva sobre el inicio. */
  endDate?: string;
  limit: number;
  offset: number;
}

export interface AppointmentListResult {
  data: AppointmentRow[];
  total: number;
}

/** Listado filtrado por acceso al paciente, paciente, terapeuta, estado y fechas. */
export async function listAppointments(
  db: Database,
  scope: ClinicalScope,
  filters: AppointmentFilters,
): Promise<AppointmentListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const access = patientAccessCondition(scope);
  conditions.push(access.sql);
  params.push(...access.params);

  if (filters.patientId !== undefined) {
    conditions.push('a.patient_id = ?');
    params.push(filters.patientId);
  }
  if (filters.therapistId !== undefined) {
    conditions.push('a.therapist_id = ?');
    params.push(filters.therapistId);
  }
  if (filters.status !== undefined) {
    conditions.push('a.status = ?');
    params.push(filters.status);
  }
  if (filters.startDate !== undefined) {
    conditions.push('a.start_datetime >= ?');
    params.push(filters.startDate);
  }
  if (filters.endDate !== undefined) {
    conditions.push('a.start_datetime <= ?');
    params.push(filters.endDate);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     ${where}`,
    params,
  );
  const rows = await db.all<AppointmentRow>(
    `${APPOINTMENT_SELECT}
     ${where}
     ORDER BY a.start_datetime ASC, a.id ASC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findAppointmentById(
  db: Database,
  id: number,
): Promise<AppointmentRow | null> {
  return db.first<AppointmentRow>(`${APPOINTMENT_SELECT} WHERE a.id = ?`, [id]);
}

/**
 * Primera cita activa del terapeuta que cruza el intervalo `[start, end)`.
 * La comparación `start < end_otra AND end > start_otra` implementa el
 * solapamiento semiabierto; las citas canceladas y las ausencias no bloquean.
 */
export async function findOverlappingAppointment(
  db: Database,
  input: {
    therapistId: number | null;
    start: string;
    end: string;
    status: AppointmentStatus;
    excludeId?: number;
  },
): Promise<{ id: number } | null> {
  if (input.therapistId === null) return null;
  if (!ACTIVE_APPOINTMENT_STATUSES.includes(input.status)) return null;

  const conditions = [
    'therapist_id = ?',
    "status NOT IN ('cancelled', 'no_show')",
    'start_datetime < ?',
    'end_datetime > ?',
  ];
  const params: Array<string | number> = [input.therapistId, input.end, input.start];

  if (input.excludeId !== undefined) {
    conditions.push('id <> ?');
    params.push(input.excludeId);
  }

  return db.first<{ id: number }>(
    `SELECT id FROM appointments
     WHERE ${conditions.join(' AND ')}
     ORDER BY start_datetime ASC, id ASC
     LIMIT 1`,
    params,
  );
}

/**
 * Lanza 409 si el horario resultante se cruza con otra cita activa del mismo
 * terapeuta. El `details` incluye `conflict_id`, como documenta el contrato.
 */
export async function assertNoAppointmentOverlap(
  db: Database,
  input: {
    therapistId: number | null;
    start: string;
    end: string;
    status: AppointmentStatus;
    excludeId?: number;
  },
): Promise<void> {
  const conflictRow = await findOverlappingAppointment(db, input);
  if (conflictRow) {
    throw conflict('El terapeuta ya tiene una cita en ese horario.', [
      { conflict_id: conflictRow.id },
    ]);
  }
}

/**
 * Autorización de borrado: responsable de la cita, responsable actual del
 * paciente o `admin`. La lectura y edición solo exigen acceso al paciente.
 */
export function canManageAppointment(
  user: AuthUser,
  appointment: AppointmentRow,
  patient: PatientRow,
): boolean {
  if (user.role === 'admin') return true;
  if (appointment.therapist_id !== null && appointment.therapist_id === user.id) return true;
  return patient.therapist_id === user.id;
}

/** Transiciones permitidas de estado (contrato, sección 7.6). */
export const APPOINTMENT_STATUS_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  pending: ['confirmed', 'cancelled', 'no_show'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: ['pending'],
  no_show: ['pending'],
};

export function canTransitionStatus(
  from: AppointmentStatus,
  to: AppointmentStatus,
): boolean {
  return APPOINTMENT_STATUS_TRANSITIONS[from].includes(to);
}
