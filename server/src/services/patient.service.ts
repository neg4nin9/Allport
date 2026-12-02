import { db } from '../db/connection';
import {
  Patient,
  PatientShare,
  PatientTransfer,
  CreatePatientInput,
  UpdatePatientInput,
  TransferPatientResult,
  SharePatientResult,
  PatientSharingInfo,
  PatientShareWithTherapist,
  SharingTherapistOption,
} from '../types/patient.types';
import { JwtUserPayload } from '../types/auth';
import { UserRole } from '../types/database';
import {
  canAccessPatient,
  createHttpError,
  getAccessibleTherapistScope,
} from '../utils/authorization';

export { canAccessPatient };

export class PatientService {
  /**
   * Validates that a given therapist_id references an existing admin or therapist user.
   */
  public static validateTherapistUser(therapistId: number): void {
    const user = db
      .prepare('SELECT id, role FROM users WHERE id = ?')
      .get(therapistId) as { id: number; role: UserRole } | undefined;

    if (!user) {
      throw createHttpError(`El terapeuta con ID ${therapistId} no existe`, 400);
    }

    if (user.role === 'assistant') {
      throw createHttpError(
        'Un usuario con rol assistant no puede ser asignado como terapeuta responsable',
        400
      );
    }
  }

  /**
   * Retrieves all patients accessible by the requesting user,
   * optionally filtering by search term on first_name and/or last_name.
   */
  public static getAll(
    search?: string,
    limit: number = 50,
    offset: number = 0,
    user?: JwtUserPayload
  ): Patient[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (user) {
      const access = getAccessibleTherapistScope(user);
      if (access.scope === 'none') {
        return [];
      }
      if (access.scope === 'therapist') {
        conditions.push(
          '(patients.therapist_id = ? OR EXISTS (SELECT 1 FROM patient_shares ps WHERE ps.patient_id = patients.id AND ps.therapist_id = ?))'
        );
        params.push(access.therapistId, access.therapistId);
      }
    }

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      conditions.push(
        "(first_name LIKE ? OR last_name LIKE ? OR (first_name || ' ' || last_name) LIKE ?)"
      );
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const stmt = db.prepare(`
      SELECT * FROM patients
      ${whereClause}
      ORDER BY last_name ASC, first_name ASC
      LIMIT ? OFFSET ?
    `);
    params.push(limit, offset);
    return stmt.all(...params) as Patient[];
  }

  /**
   * Retrieves a single patient by ID.
   */
  public static getById(id: number): Patient | null {
    const stmt = db.prepare('SELECT * FROM patients WHERE id = ?');
    const patient = stmt.get(id) as Patient | undefined;
    return patient || null;
  }

  /**
   * Creates a new patient record.
   */
  public static create(data: CreatePatientInput): Patient {
    const stmt = db.prepare(`
      INSERT INTO patients (
        therapist_id,
        first_name,
        last_name,
        dob,
        phone,
        email,
        emergency_contact_name,
        emergency_contact_phone,
        medical_history
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.therapist_id ?? null,
      data.first_name.trim(),
      data.last_name.trim(),
      data.dob ?? null,
      data.phone ?? null,
      data.email ?? null,
      data.emergency_contact_name ?? null,
      data.emergency_contact_phone ?? null,
      data.medical_history ?? null
    );

    const inserted = PatientService.getById(Number(result.lastInsertRowid));
    if (!inserted) {
      throw new Error('Failed to retrieve newly created patient');
    }
    return inserted;
  }

  /**
   * Updates an existing patient record.
   */
  public static update(id: number, data: UpdatePatientInput): Patient | null {
    const existing = PatientService.getById(id);
    if (!existing) {
      return null;
    }

    const fields: string[] = [];
    const values: any[] = [];

    if (data.therapist_id !== undefined) {
      fields.push('therapist_id = ?');
      values.push(data.therapist_id);
    }
    if (data.first_name !== undefined) {
      fields.push('first_name = ?');
      values.push(data.first_name.trim());
    }
    if (data.last_name !== undefined) {
      fields.push('last_name = ?');
      values.push(data.last_name.trim());
    }
    if (data.dob !== undefined) {
      fields.push('dob = ?');
      values.push(data.dob);
    }
    if (data.phone !== undefined) {
      fields.push('phone = ?');
      values.push(data.phone);
    }
    if (data.email !== undefined) {
      fields.push('email = ?');
      values.push(data.email);
    }
    if (data.emergency_contact_name !== undefined) {
      fields.push('emergency_contact_name = ?');
      values.push(data.emergency_contact_name);
    }
    if (data.emergency_contact_phone !== undefined) {
      fields.push('emergency_contact_phone = ?');
      values.push(data.emergency_contact_phone);
    }
    if (data.medical_history !== undefined) {
      fields.push('medical_history = ?');
      values.push(data.medical_history);
    }

    if (fields.length > 0) {
      values.push(id);
      const sql = `UPDATE patients SET ${fields.join(', ')} WHERE id = ?`;
      db.prepare(sql).run(...values);
    }

    return PatientService.getById(id);
  }

  /**
   * Deletes a patient by ID. Cascade deletion triggers for sessions, appointments, etc.
   */
  public static delete(id: number): boolean {
    const stmt = db.prepare('DELETE FROM patients WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Validates that the target user exists and holds the 'therapist' role.
   */
  public static validateTargetTherapist(therapistId: number): { id: number; role: UserRole } {
    const user = db
      .prepare('SELECT id, role FROM users WHERE id = ?')
      .get(therapistId) as { id: number; role: UserRole } | undefined;

    if (!user) {
      throw createHttpError(`El terapeuta con ID ${therapistId} no existe`, 400);
    }

    if (user.role !== 'therapist') {
      throw createHttpError(
        'El usuario destino debe tener el rol therapist',
        400
      );
    }

    return user;
  }

  /**
   * Transfers patient ownership to another therapist, clears any redundant share,
   * and logs an audit entry in patient_transfers atomically.
   */
  public static transfer(
    patientId: number,
    toTherapistId: number,
    actorId: number
  ): TransferPatientResult {
    PatientService.validateTargetTherapist(toTherapistId);

    const runTransfer = db.transaction((): TransferPatientResult => {
      const patient = PatientService.getById(patientId);
      if (!patient) {
        throw createHttpError(`Patient with ID ${patientId} not found`, 404);
      }

      if (patient.therapist_id === toTherapistId) {
        throw createHttpError('El paciente ya pertenece a este terapeuta', 400);
      }

      db.prepare('UPDATE patients SET therapist_id = ? WHERE id = ?').run(
        toTherapistId,
        patientId
      );

      db.prepare('DELETE FROM patient_shares WHERE patient_id = ? AND therapist_id = ?').run(
        patientId,
        toTherapistId
      );

      const transferResult = db
        .prepare(
          `INSERT INTO patient_transfers (patient_id, from_therapist_id, to_therapist_id, action, actor_id)
           VALUES (?, ?, ?, 'transfer', ?)`
        )
        .run(patientId, patient.therapist_id, toTherapistId, actorId);

      const updatedPatient = PatientService.getById(patientId);
      const transfer = db
        .prepare('SELECT * FROM patient_transfers WHERE id = ?')
        .get(Number(transferResult.lastInsertRowid)) as PatientTransfer | undefined;

      if (!updatedPatient || !transfer) {
        throw new Error('Failed to retrieve transfer result');
      }

      return { patient: updatedPatient, transfer };
    });

    return runTransfer();
  }

  /**
   * Shares patient access with another therapist and logs an audit entry in patient_transfers.
   */
  public static share(
    patientId: number,
    toTherapistId: number,
    actorId: number
  ): SharePatientResult {
    PatientService.validateTargetTherapist(toTherapistId);

    const runShare = db.transaction((): SharePatientResult => {
      const patient = PatientService.getById(patientId);
      if (!patient) {
        throw createHttpError(`Patient with ID ${patientId} not found`, 404);
      }

      if (patient.therapist_id === toTherapistId || actorId === toTherapistId) {
        throw createHttpError(
          'No se puede compartir un paciente consigo mismo o con su terapeuta titular actual',
          400
        );
      }

      const existingShare = db
        .prepare('SELECT id FROM patient_shares WHERE patient_id = ? AND therapist_id = ?')
        .get(patientId, toTherapistId);

      if (existingShare) {
        throw createHttpError(
          'El paciente ya está compartido con este terapeuta',
          409
        );
      }

      const shareResult = db
        .prepare(
          `INSERT INTO patient_shares (patient_id, therapist_id, granted_by)
           VALUES (?, ?, ?)`
        )
        .run(patientId, toTherapistId, actorId);

      const transferResult = db
        .prepare(
          `INSERT INTO patient_transfers (patient_id, from_therapist_id, to_therapist_id, action, actor_id)
           VALUES (?, ?, ?, 'share', ?)`
        )
        .run(patientId, patient.therapist_id, toTherapistId, actorId);

      const share = db
        .prepare('SELECT * FROM patient_shares WHERE id = ?')
        .get(Number(shareResult.lastInsertRowid)) as PatientShare | undefined;
      const transfer = db
        .prepare('SELECT * FROM patient_transfers WHERE id = ?')
        .get(Number(transferResult.lastInsertRowid)) as PatientTransfer | undefined;

      if (!share || !transfer) {
        throw new Error('Failed to retrieve share result');
      }

      return { share, transfer };
    });

    return runShare();
  }

  /**
   * Revokes a shared patient access entry for a therapist.
   */
  public static revokeShare(patientId: number, therapistId: number): boolean {
    const result = db
      .prepare('DELETE FROM patient_shares WHERE patient_id = ? AND therapist_id = ?')
      .run(patientId, therapistId);
    return result.changes > 0;
  }

  /**
   * Returns the ownership context of a patient: current titling therapist,
   * active shares (with therapist names) and the list of candidate therapists
   * that can receive access.
   */
  public static getSharingInfo(patientId: number): PatientSharingInfo | null {
    const patient = PatientService.getById(patientId);
    if (!patient) {
      return null;
    }

    const owner = patient.therapist_id
      ? (db
          .prepare('SELECT full_name FROM users WHERE id = ?')
          .get(patient.therapist_id) as { full_name: string } | undefined)
      : undefined;

    const shares = db
      .prepare(
        `SELECT ps.id, ps.patient_id, ps.therapist_id, ps.granted_by, ps.created_at,
                u.full_name AS therapist_name
         FROM patient_shares ps
         LEFT JOIN users u ON u.id = ps.therapist_id
         WHERE ps.patient_id = ?
         ORDER BY ps.created_at ASC, ps.id ASC`
      )
      .all(patientId) as PatientShareWithTherapist[];

    const therapists = db
      .prepare(
        `SELECT id, full_name
         FROM users
         WHERE role = 'therapist' AND id != ?
         ORDER BY full_name ASC`
      )
      .all(patient.therapist_id ?? -1) as SharingTherapistOption[];

    return {
      patient_id: patient.id,
      therapist_id: patient.therapist_id,
      therapist_name: owner?.full_name ?? null,
      shares,
      therapists,
    };
  }
}
