import { db } from '../db/connection';
import {
  QuickNote,
  QuickNoteWithDetails,
  CreateQuickNoteInput,
  UpdateQuickNoteInput,
  QuickNoteFilters,
} from '../types/quick-note.types';
import { JwtUserPayload } from '../types/auth';
import { getAccessibleTherapistScope } from '../utils/authorization';

export class QuickNoteService {
  /**
   * Retrieves quick notes with optional filters:
   * patient_id, category_tag, search (in content), limit, offset,
   * scoped to the requesting user's accessible patients.
   * Joins patient details.
   */
  public static getAll(
    filters: QuickNoteFilters = {},
    user?: JwtUserPayload
  ): QuickNoteWithDetails[] {
    const { patient_id, category_tag, search, limit = 50, offset = 0 } = filters;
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

    if (patient_id !== undefined) {
      conditions.push('qn.patient_id = ?');
      params.push(patient_id);
    }

    if (category_tag && category_tag.trim() !== '') {
      conditions.push('qn.category_tag = ?');
      params.push(category_tag.trim());
    }

    if (search && search.trim() !== '') {
      conditions.push('qn.content LIKE ?');
      params.push(`%${search.trim()}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        qn.id,
        qn.patient_id,
        qn.content,
        qn.category_tag,
        qn.created_at,
        qn.updated_at,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name
      FROM quick_notes qn
      INNER JOIN patients p ON qn.patient_id = p.id
      ${whereClause}
      ORDER BY qn.created_at DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params) as QuickNoteWithDetails[];
  }

  /**
   * Retrieves a single quick note by its ID, joined with patient details.
   */
  public static getById(id: number): QuickNoteWithDetails | null {
    const query = `
      SELECT 
        qn.id,
        qn.patient_id,
        qn.content,
        qn.category_tag,
        qn.created_at,
        qn.updated_at,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name
      FROM quick_notes qn
      INNER JOIN patients p ON qn.patient_id = p.id
      WHERE qn.id = ?
    `;

    const note = db.prepare(query).get(id) as QuickNoteWithDetails | undefined;
    return note || null;
  }

  /**
   * Retrieves all quick notes for a specific patient.
   */
  public static getByPatientId(
    patientId: number,
    limit: number = 50,
    offset: number = 0
  ): QuickNoteWithDetails[] {
    return this.getAll({ patient_id: patientId, limit, offset });
  }

  /**
   * Creates a new quick note.
   */
  public static create(data: CreateQuickNoteInput): QuickNoteWithDetails {
    // Verify patient exists
    const patientExists = db.prepare('SELECT id FROM patients WHERE id = ?').get(data.patient_id);
    if (!patientExists) {
      throw new Error(`Patient with ID ${data.patient_id} does not exist`);
    }

    const stmt = db.prepare(`
      INSERT INTO quick_notes (patient_id, content, category_tag, created_at, updated_at)
      VALUES (?, ?, ?, datetime('now'), datetime('now'))
    `);

    const result = stmt.run(
      data.patient_id,
      data.content.trim(),
      data.category_tag?.trim() || 'general'
    );

    const insertedId = Number(result.lastInsertRowid);
    const createdNote = this.getById(insertedId);

    if (!createdNote) {
      throw new Error('Failed to retrieve newly created quick note');
    }

    return createdNote;
  }

  /**
   * Updates an existing quick note.
   */
  public static update(id: number, data: UpdateQuickNoteInput): QuickNoteWithDetails | null {
    const existing = this.getById(id);
    if (!existing) {
      return null;
    }

    const updates: string[] = ['updated_at = datetime(\'now\')'];
    const params: any[] = [];

    if (data.content !== undefined) {
      updates.push('content = ?');
      params.push(data.content.trim());
    }

    if (data.category_tag !== undefined) {
      updates.push('category_tag = ?');
      params.push(data.category_tag ? data.category_tag.trim() : null);
    }

    if (params.length === 0) {
      return existing;
    }

    params.push(id);
    const query = `UPDATE quick_notes SET ${updates.join(', ')} WHERE id = ?`;
    db.prepare(query).run(...params);

    return this.getById(id);
  }

  /**
   * Deletes a quick note by ID.
   */
  public static delete(id: number): boolean {
    const result = db.prepare('DELETE FROM quick_notes WHERE id = ?').run(id);
    return result.changes > 0;
  }
}
