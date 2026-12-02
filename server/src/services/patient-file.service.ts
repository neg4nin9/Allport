import fs from 'fs';
import path from 'path';
import { db } from '../db/connection';
import { UPLOAD_DIR } from '../middlewares/upload.middleware';
import {
  PatientFile,
  PatientFileWithDetails,
  CreatePatientFileInput,
  FileFilters,
} from '../types/patient-file.types';
import { JwtUserPayload } from '../types/auth';
import { getAccessibleTherapistScope } from '../utils/authorization';

export class PatientFileService {
  /**
   * Retrieves files with optional filters:
   * patient_id, search (by original_name), limit, offset,
   * scoped to the requesting user's accessible patients.
   * Joins patient details.
   */
  public static getAll(
    filters: FileFilters = {},
    user?: JwtUserPayload
  ): PatientFileWithDetails[] {
    const { patient_id, search, limit = 50, offset = 0 } = filters;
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
      conditions.push('pf.patient_id = ?');
      params.push(patient_id);
    }

    if (search && search.trim() !== '') {
      conditions.push('(pf.original_name LIKE ? OR pf.file_name LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        pf.id,
        pf.patient_id,
        COALESCE(pf.filename, pf.file_name) AS filename,
        COALESCE(pf.original_name, pf.file_name) AS original_name,
        COALESCE(pf.mime_type, pf.file_type) AS mime_type,
        COALESCE(pf.size, 0) AS size,
        COALESCE(pf.path, pf.file_path) AS path,
        COALESCE(pf.created_at, pf.uploaded_at) AS created_at,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name
      FROM patient_files pf
      INNER JOIN patients p ON pf.patient_id = p.id
      ${whereClause}
      ORDER BY COALESCE(pf.created_at, pf.uploaded_at) DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);
    return db.prepare(query).all(...params) as PatientFileWithDetails[];
  }

  /**
   * Retrieves a single file record by ID, joined with patient details.
   */
  public static getById(id: number): PatientFileWithDetails | null {
    const query = `
      SELECT 
        pf.id,
        pf.patient_id,
        COALESCE(pf.filename, pf.file_name) AS filename,
        COALESCE(pf.original_name, pf.file_name) AS original_name,
        COALESCE(pf.mime_type, pf.file_type) AS mime_type,
        COALESCE(pf.size, 0) AS size,
        COALESCE(pf.path, pf.file_path) AS path,
        COALESCE(pf.created_at, pf.uploaded_at) AS created_at,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name
      FROM patient_files pf
      INNER JOIN patients p ON pf.patient_id = p.id
      WHERE pf.id = ?
    `;

    const file = db.prepare(query).get(id) as PatientFileWithDetails | undefined;
    return file || null;
  }

  /**
   * Retrieves all files for a specific patient.
   */
  public static getByPatientId(
    patientId: number,
    limit: number = 50,
    offset: number = 0
  ): PatientFileWithDetails[] {
    return this.getAll({ patient_id: patientId, limit, offset });
  }

  /**
   * Creates a new patient file record in the database.
   * Stores both standard fields and legacy columns for complete backward compatibility.
   */
  public static create(data: CreatePatientFileInput): PatientFileWithDetails {
    // Verify patient exists
    const patientExists = db.prepare('SELECT id FROM patients WHERE id = ?').get(data.patient_id);
    if (!patientExists) {
      throw new Error(`Patient with ID ${data.patient_id} does not exist`);
    }

    const stmt = db.prepare(`
      INSERT INTO patient_files (
        patient_id,
        filename,
        original_name,
        mime_type,
        size,
        path,
        file_name,
        file_path,
        file_type,
        created_at,
        uploaded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `);

    const result = stmt.run(
      data.patient_id,
      data.filename,
      data.original_name,
      data.mime_type,
      data.size,
      data.path,
      data.original_name,
      data.path,
      data.mime_type
    );

    const insertedId = Number(result.lastInsertRowid);
    const createdFile = this.getById(insertedId);

    if (!createdFile) {
      throw new Error('Failed to retrieve newly uploaded file metadata');
    }

    return createdFile;
  }

  /**
   * Resolves the absolute path of a file on the server's filesystem.
   */
  public static resolvePhysicalPath(file: PatientFile): string | null {
    // 1. Try file.path directly if absolute
    if (file.path && path.isAbsolute(file.path) && fs.existsSync(file.path)) {
      return file.path;
    }

    // 2. Try file.path relative to UPLOAD_DIR
    if (file.path) {
      const relPath = path.resolve(UPLOAD_DIR, path.basename(file.path));
      if (fs.existsSync(relPath)) {
        return relPath;
      }
    }

    // 3. Try filename in UPLOAD_DIR
    if (file.filename) {
      const resolved = path.resolve(UPLOAD_DIR, file.filename);
      if (fs.existsSync(resolved)) {
        return resolved;
      }
    }

    return null;
  }

  /**
   * Deletes a file record from the database AND unlinks the physical file from disk.
   */
  public static delete(id: number): boolean {
    const file = this.getById(id);
    if (!file) {
      return false;
    }

    // Try to remove physical file
    try {
      const physicalPath = this.resolvePhysicalPath(file);
      if (physicalPath && fs.existsSync(physicalPath)) {
        fs.unlinkSync(physicalPath);
      }
    } catch (err) {
      console.warn(`[PatientFileService.delete] Could not delete physical file for ID ${id}:`, err);
    }

    // Delete record from database
    const result = db.prepare('DELETE FROM patient_files WHERE id = ?').run(id);
    return result.changes > 0;
  }
}
