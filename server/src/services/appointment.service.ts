import { db } from '../db/connection';
import {
  CreateAppointmentInput,
  UpdateAppointmentInput,
  AppointmentWithDetails,
  AppointmentStatus,
  AppointmentQueryParams,
} from '../types/appointment.types';
import { JwtUserPayload } from '../types/auth';
import { getAccessibleTherapistScope } from '../utils/authorization';

function normalizeStartDate(dateStr: string): string {
  // If format is YYYY-MM-DD, expand to beginning of day
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return `${dateStr}T00:00:00`;
  }
  return dateStr;
}

function normalizeEndDate(dateStr: string): string {
  // If format is YYYY-MM-DD, expand to end of day
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return `${dateStr}T23:59:59.999`;
  }
  return dateStr;
}

export class AppointmentService {
  /**
   * Retrieves appointments with optional filters:
   * patient_id, therapist_id, status, and date range (startDate / endDate),
   * scoped to the requesting user's accessible patients.
   * Returns appointments joined with patient and therapist info, ordered chronologically.
   */
  public static getAll(
    filters: AppointmentQueryParams = {},
    user?: JwtUserPayload
  ): AppointmentWithDetails[] {
    const {
      patient_id,
      therapist_id,
      status,
      startDate,
      endDate,
      limit = 100,
      offset = 0,
    } = filters;

    const conditions: string[] = [];
    const params: any[] = [];

    if (user) {
      const access = getAccessibleTherapistScope(user);
      if (access.scope === 'none') {
        return [];
      }
      if (access.scope === 'therapist') {
        conditions.push('p.therapist_id = ?');
        params.push(access.therapistId);
      }
    }

    if (patient_id) {
      conditions.push('a.patient_id = ?');
      params.push(patient_id);
    }

    if (therapist_id) {
      conditions.push('a.therapist_id = ?');
      params.push(therapist_id);
    }

    if (status) {
      conditions.push('a.status = ?');
      params.push(status);
    }

    // Date range filtering (Calendar overlap algorithm)
    if (startDate && endDate) {
      const normStart = normalizeStartDate(startDate);
      const normEnd = normalizeEndDate(endDate);
      conditions.push('a.start_datetime <= ? AND a.end_datetime >= ?');
      params.push(normEnd, normStart);
    } else if (startDate) {
      const normStart = normalizeStartDate(startDate);
      conditions.push('a.end_datetime >= ?');
      params.push(normStart);
    } else if (endDate) {
      const normEnd = normalizeEndDate(endDate);
      conditions.push('a.start_datetime <= ?');
      params.push(normEnd);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        a.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        p.phone AS patient_phone,
        p.email AS patient_email,
        u.full_name AS therapist_name
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN users u ON a.therapist_id = u.id
      ${whereClause}
      ORDER BY a.start_datetime ASC, a.id ASC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(sql).all(...params) as AppointmentWithDetails[];
  }

  /**
   * Retrieves a single appointment by ID with patient and therapist details.
   */
  public static getById(id: number): AppointmentWithDetails | null {
    const sql = `
      SELECT
        a.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        p.phone AS patient_phone,
        p.email AS patient_email,
        u.full_name AS therapist_name
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN users u ON a.therapist_id = u.id
      WHERE a.id = ?
    `;
    const appointment = db.prepare(sql).get(id) as AppointmentWithDetails | undefined;
    return appointment || null;
  }

  /**
   * Retrieves all appointments for a specific patient.
   */
  public static getByPatientId(patientId: number, limit: number = 50, offset: number = 0): AppointmentWithDetails[] {
    const sql = `
      SELECT
        a.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        p.phone AS patient_phone,
        p.email AS patient_email,
        u.full_name AS therapist_name
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN users u ON a.therapist_id = u.id
      WHERE a.patient_id = ?
      ORDER BY a.start_datetime ASC, a.id ASC
      LIMIT ? OFFSET ?
    `;
    return db.prepare(sql).all(patientId, limit, offset) as AppointmentWithDetails[];
  }

  /**
   * Counts the total appointments matching the given filters.
   */
  public static count(
    filters: Omit<AppointmentQueryParams, 'limit' | 'offset'> = {},
    user?: JwtUserPayload
  ): number {
    const { patient_id, therapist_id, status, startDate, endDate } = filters;
    const conditions: string[] = [];
    const params: any[] = [];

    if (user) {
      const access = getAccessibleTherapistScope(user);
      if (access.scope === 'none') {
        return 0;
      }
      if (access.scope === 'therapist') {
        conditions.push('p.therapist_id = ?');
        params.push(access.therapistId);
      }
    }

    if (patient_id) {
      conditions.push('a.patient_id = ?');
      params.push(patient_id);
    }
    if (therapist_id) {
      conditions.push('a.therapist_id = ?');
      params.push(therapist_id);
    }
    if (status) {
      conditions.push('a.status = ?');
      params.push(status);
    }
    if (startDate && endDate) {
      conditions.push('a.start_datetime <= ? AND a.end_datetime >= ?');
      params.push(normalizeEndDate(endDate), normalizeStartDate(startDate));
    } else if (startDate) {
      conditions.push('a.end_datetime >= ?');
      params.push(normalizeStartDate(startDate));
    } else if (endDate) {
      conditions.push('a.start_datetime <= ?');
      params.push(normalizeEndDate(endDate));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT COUNT(*) AS total FROM appointments a JOIN patients p ON a.patient_id = p.id ${whereClause}`;
    const row = db.prepare(sql).get(...params) as { total: number };
    return row.total;
  }

  /**
   * Creates a new appointment.
   */
  public static create(data: CreateAppointmentInput): AppointmentWithDetails {
    // Verify patient existence
    const patientExists = db.prepare('SELECT id FROM patients WHERE id = ?').get(data.patient_id);
    if (!patientExists) {
      throw new Error(`Patient with ID ${data.patient_id} does not exist`);
    }

    // Verify therapist existence
    const therapistExists = db.prepare('SELECT id FROM users WHERE id = ?').get(data.therapist_id);
    if (!therapistExists) {
      throw new Error(`Therapist with ID ${data.therapist_id} does not exist`);
    }

    const stmt = db.prepare(`
      INSERT INTO appointments (
        patient_id,
        therapist_id,
        title,
        start_datetime,
        end_datetime,
        status,
        type_color,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.patient_id,
      data.therapist_id,
      data.title,
      data.start_datetime,
      data.end_datetime,
      data.status ?? 'confirmed',
      data.type_color ?? '#3B82F6',
      data.notes ?? null
    );

    const inserted = AppointmentService.getById(Number(result.lastInsertRowid));
    if (!inserted) {
      throw new Error('Failed to retrieve newly created appointment');
    }
    return inserted;
  }

  /**
   * Updates an existing appointment.
   */
  public static update(id: number, data: UpdateAppointmentInput): AppointmentWithDetails | null {
    const existing = AppointmentService.getById(id);
    if (!existing) {
      return null;
    }

    if (data.patient_id !== undefined) {
      const patientExists = db.prepare('SELECT id FROM patients WHERE id = ?').get(data.patient_id);
      if (!patientExists) {
        throw new Error(`Patient with ID ${data.patient_id} does not exist`);
      }
    }

    if (data.therapist_id !== undefined) {
      const therapistExists = db.prepare('SELECT id FROM users WHERE id = ?').get(data.therapist_id);
      if (!therapistExists) {
        throw new Error(`Therapist with ID ${data.therapist_id} does not exist`);
      }
    }

    // Date consistency validation
    const newStart = data.start_datetime ?? existing.start_datetime;
    const newEnd = data.end_datetime ?? existing.end_datetime;
    if (new Date(newEnd).getTime() < new Date(newStart).getTime()) {
      throw new Error('La fecha y hora de fin debe ser posterior o igual a la de inicio');
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (data.patient_id !== undefined) {
      fields.push('patient_id = ?');
      values.push(data.patient_id);
    }
    if (data.therapist_id !== undefined) {
      fields.push('therapist_id = ?');
      values.push(data.therapist_id);
    }
    if (data.title !== undefined) {
      fields.push('title = ?');
      values.push(data.title);
    }
    if (data.start_datetime !== undefined) {
      fields.push('start_datetime = ?');
      values.push(data.start_datetime);
    }
    if (data.end_datetime !== undefined) {
      fields.push('end_datetime = ?');
      values.push(data.end_datetime);
    }
    if (data.status !== undefined) {
      fields.push('status = ?');
      values.push(data.status);
    }
    if (data.type_color !== undefined) {
      fields.push('type_color = ?');
      values.push(data.type_color);
    }
    if (data.notes !== undefined) {
      fields.push('notes = ?');
      values.push(data.notes);
    }

    if (fields.length > 0) {
      values.push(id);
      const sql = `UPDATE appointments SET ${fields.join(', ')} WHERE id = ?`;
      db.prepare(sql).run(...values);
    }

    return AppointmentService.getById(id);
  }

  /**
   * Updates only the status of an appointment.
   */
  public static updateStatus(id: number, status: AppointmentStatus): AppointmentWithDetails | null {
    const existing = AppointmentService.getById(id);
    if (!existing) {
      return null;
    }

    db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, id);
    return AppointmentService.getById(id);
  }

  /**
   * Deletes an appointment by ID.
   */
  public static delete(id: number): boolean {
    const stmt = db.prepare('DELETE FROM appointments WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }
}
