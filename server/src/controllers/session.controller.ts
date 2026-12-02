import { Request, Response } from 'express';
import { ZodError } from 'zod';
import { SessionService } from '../services/session.service';
import { PatientService } from '../services/patient.service';
import {
  createSessionSchema,
  updateSessionSchema,
  sessionQuerySchema,
} from '../schemas/session.schema';
import { canAccessPatient } from '../utils/authorization';

export class SessionController {
  /**
   * GET /api/sessions
   * List sessions with optional filters: patient_id, therapist_id, from_date, to_date.
   */
  public static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const parsedQuery = sessionQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid query parameters',
          details: parsedQuery.error.issues,
        });
        return;
      }

      const { patient_id, therapist_id, from_date, to_date, limit, offset } = parsedQuery.data;
      const sessions = SessionService.getAll(
        patient_id,
        therapist_id,
        from_date,
        to_date,
        limit,
        offset,
        req.user
      );

      res.status(200).json(sessions);
    } catch (error) {
      console.error('[SessionController.getAll] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching sessions',
      });
    }
  }

  /**
   * GET /api/patients/:patientId/sessions
   * List all sessions for a specific patient (nested route).
   */
  public static async getByPatientId(req: Request, res: Response): Promise<void> {
    try {
      const patientId = parseInt(req.params.patientId, 10);
      if (isNaN(patientId) || patientId <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const patient = PatientService.getById(patientId);
      if (!patient) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${patientId} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, patientId)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para ver las sesiones de este paciente',
        });
        return;
      }

      const parsedQuery = sessionQuerySchema.pick({ limit: true, offset: true }).safeParse(req.query);
      const limit = parsedQuery.success ? parsedQuery.data.limit : 50;
      const offset = parsedQuery.success ? parsedQuery.data.offset : 0;

      const sessions = SessionService.getByPatientId(patientId, limit, offset);
      const total = SessionService.countByPatientId(patientId);

      res.status(200).json({ data: sessions, total, limit, offset });
    } catch (error) {
      console.error('[SessionController.getByPatientId] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching patient sessions',
      });
    }
  }

  /**
   * GET /api/sessions/:id
   * Get a single session by ID.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid session ID',
        });
        return;
      }

      const session = SessionService.getById(id);
      if (!session) {
        res.status(404).json({
          error: 'Not Found',
          message: `Session with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, session.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para acceder a esta sesión',
        });
        return;
      }

      res.status(200).json(session);
    } catch (error) {
      console.error('[SessionController.getById] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching session details',
      });
    }
  }

  /**
   * POST /api/sessions
   * Create a new clinical session (SOAP note).
   * The therapist_id is auto-populated from the authenticated user if not provided.
   */
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      // Prevent therapist_id spoofing: non-admin users cannot specify a different therapist_id
      const authenticatedUserId = req.user?.id;
      const therapistId =
        req.user?.role === 'admin'
          ? (req.body.therapist_id ?? authenticatedUserId)
          : authenticatedUserId;

      const bodyWithTherapist = {
        ...req.body,
        therapist_id: therapistId,
      };

      const parseResult = createSessionSchema.safeParse(bodyWithTherapist);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for session data',
          details: parseResult.error.issues,
        });
        return;
      }

      const data = parseResult.data;
      const patient = PatientService.getById(data.patient_id);
      if (patient && !canAccessPatient(req.user!, data.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para crear sesiones para este paciente',
        });
        return;
      }

      const newSession = SessionService.create({
        patient_id: data.patient_id,
        therapist_id: data.therapist_id ?? req.user!.id,
        session_date: data.session_date,
        subjective: data.subjective,
        objective: data.objective,
        assessment: data.assessment,
        plan: data.plan,
        general_notes: data.general_notes,
      });

      res.status(201).json(newSession);
    } catch (error: any) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed',
          details: error.issues,
        });
        return;
      }

      if (typeof error?.statusCode === 'number') {
        res.status(error.statusCode).json({
          error: error.statusCode === 400 ? 'Bad Request' : 'Error',
          message: error.message,
        });
        return;
      }

      console.error('[SessionController.create] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while creating the session',
      });
    }
  }

  /**
   * PUT /api/sessions/:id
   * Update SOAP fields on an existing session.
   */
  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid session ID',
        });
        return;
      }

      const existing = SessionService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Session with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para modificar esta sesión',
        });
        return;
      }

      const parseResult = updateSessionSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for session update data',
          details: parseResult.error.issues,
        });
        return;
      }

      const updated = SessionService.update(id, parseResult.data);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Session with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed',
          details: error.issues,
        });
        return;
      }

      console.error('[SessionController.update] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while updating the session',
      });
    }
  }

  /**
   * DELETE /api/sessions/:id
   * Delete a session by ID.
   */
  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid session ID',
        });
        return;
      }

      const existing = SessionService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Session with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para eliminar esta sesión',
        });
        return;
      }

      SessionService.delete(id);

      res.status(200).json({
        message: 'Session deleted successfully',
        id,
      });
    } catch (error) {
      console.error('[SessionController.delete] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while deleting the session',
      });
    }
  }
}
