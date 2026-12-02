import { db } from '../db/connection';
import {
  Session,
  CreateSessionInput,
  UpdateSessionInput,
  SessionWithDetails,
} from '../types/session.types';
import { JwtUserPayload } from '../types/auth';
import { createHttpError, getAccessibleTherapistScope } from '../utils/authorization';

export class SessionService {
  /**
   * Retrieves sessions with optional filters: patient_id, therapist_id, date range,
   * scoped to the requesting user's role/patients.
   * Returns sessions joined with patient and therapist names for display.
   */
  public static getAll(
    patientId?: number,
    therapistId?: number,
    fromDate?: string,
    toDate?: string,
    limit: number = 50,
    offset: number = 0,
    user?: JwtUserPayload
  ): SessionWithDetails[] {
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

    if (patientId) {
      conditions.push('s.patient_id = ?');
      params.push(patientId);
    }
    if (therapistId) {
      conditions.push('s.therapist_id = ?');
      params.push(therapistId);
    }
    if (fromDate) {
      conditions.push('s.session_date >= ?');
      params.push(fromDate);
    }
    if (toDate) {
      conditions.push('s.session_date <= ?');
      params.push(toDate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        s.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        u.full_name AS therapist_name
      FROM sessions s
      JOIN patients p ON s.patient_id = p.id
      JOIN users u ON s.therapist_id = u.id
      ${whereClause}
      ORDER BY s.session_date DESC, s.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(sql).all(...params) as SessionWithDetails[];
  }

  /**
   * Retrieves all sessions for a specific patient, ordered by date descending.
   */
  public static getByPatientId(patientId: number, limit: number = 50, offset: number = 0): SessionWithDetails[] {
    const sql = `
      SELECT
        s.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        u.full_name AS therapist_name
      FROM sessions s
      JOIN patients p ON s.patient_id = p.id
      JOIN users u ON s.therapist_id = u.id
      WHERE s.patient_id = ?
      ORDER BY s.session_date DESC, s.created_at DESC
      LIMIT ? OFFSET ?
    `;
    return db.prepare(sql).all(patientId, limit, offset) as SessionWithDetails[];
  }

  /**
   * Retrieves a single session by ID with patient and therapist details.
   */
  public static getById(id: number): SessionWithDetails | null {
    const sql = `
      SELECT
        s.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        u.full_name AS therapist_name
      FROM sessions s
      JOIN patients p ON s.patient_id = p.id
      JOIN users u ON s.therapist_id = u.id
      WHERE s.id = ?
    `;
    const session = db.prepare(sql).get(id) as SessionWithDetails | undefined;
    return session || null;
  }

  /**
   * Creates a new clinical session (SOAP note).
   */
  public static create(data: CreateSessionInput): SessionWithDetails {
    const patientExists = db
      .prepare('SELECT id FROM patients WHERE id = ?')
      .get(data.patient_id);
    if (!patientExists) {
      throw createHttpError(`Patient with ID ${data.patient_id} does not exist`, 400);
    }

    const therapistExists = db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get(data.therapist_id);
    if (!therapistExists) {
      throw createHttpError(`Therapist with ID ${data.therapist_id} does not exist`, 400);
    }

    const stmt = db.prepare(`
      INSERT INTO sessions (
        patient_id,
        therapist_id,
        session_date,
        subjective,
        objective,
        assessment,
        plan,
        general_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.patient_id,
      data.therapist_id,
      data.session_date ?? new Date().toISOString(),
      data.subjective ?? null,
      data.objective ?? null,
      data.assessment ?? null,
      data.plan ?? null,
      data.general_notes ?? null
    );

    const inserted = SessionService.getById(Number(result.lastInsertRowid));
    if (!inserted) {
      throw new Error('Failed to retrieve newly created session');
    }
    return inserted;
  }

  /**
   * Updates an existing session's SOAP fields.
   */
  public static update(id: number, data: UpdateSessionInput): SessionWithDetails | null {
    const existing = SessionService.getById(id);
    if (!existing) {
      return null;
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (data.session_date !== undefined) {
      fields.push('session_date = ?');
      values.push(data.session_date);
    }
    if (data.subjective !== undefined) {
      fields.push('subjective = ?');
      values.push(data.subjective);
    }
    if (data.objective !== undefined) {
      fields.push('objective = ?');
      values.push(data.objective);
    }
    if (data.assessment !== undefined) {
      fields.push('assessment = ?');
      values.push(data.assessment);
    }
    if (data.plan !== undefined) {
      fields.push('plan = ?');
      values.push(data.plan);
    }
    if (data.general_notes !== undefined) {
      fields.push('general_notes = ?');
      values.push(data.general_notes);
    }

    if (fields.length > 0) {
      values.push(id);
      const sql = `UPDATE sessions SET ${fields.join(', ')} WHERE id = ?`;
      db.prepare(sql).run(...values);
    }

    return SessionService.getById(id);
  }

  /**
   * Deletes a session by ID.
   */
  public static delete(id: number): boolean {
    const stmt = db.prepare('DELETE FROM sessions WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Returns the total count of sessions for a patient (useful for pagination).
   */
  public static countByPatientId(patientId: number): number {
    const stmt = db.prepare('SELECT COUNT(*) AS total FROM sessions WHERE patient_id = ?');
    const row = stmt.get(patientId) as { total: number };
    return row.total;
  }
}
