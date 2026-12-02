import { Request, Response } from 'express';
import { QuickNoteService } from '../services/quick-note.service';
import { PatientService } from '../services/patient.service';
import {
  createQuickNoteSchema,
  updateQuickNoteSchema,
  quickNoteQuerySchema,
} from '../schemas/quick-note.schema';
import { canAccessPatient } from '../utils/authorization';

export class QuickNoteController {
  /**
   * GET /api/quick-notes
   * List quick notes with optional filters (patient_id, category_tag, search, limit, offset).
   */
  public static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const parsedQuery = quickNoteQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid query parameters',
          details: parsedQuery.error.issues,
        });
        return;
      }

      const notes = QuickNoteService.getAll(parsedQuery.data, req.user);
      res.status(200).json(notes);
    } catch (error) {
      console.error('[QuickNoteController.getAll] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching quick notes',
      });
    }
  }

  /**
   * GET /api/quick-notes/:id
   * Get single quick note by ID.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid note ID',
        });
        return;
      }

      const note = QuickNoteService.getById(id);
      if (!note) {
        res.status(404).json({
          error: 'Not Found',
          message: `Quick note with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, note.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para acceder a esta nota rápida',
        });
        return;
      }

      res.status(200).json(note);
    } catch (error) {
      console.error('[QuickNoteController.getById] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching the quick note',
      });
    }
  }

  /**
   * GET /api/patients/:patientId/quick-notes
   * List quick notes for a specific patient.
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
          message: 'No tienes permiso para ver las notas rápidas de este paciente',
        });
        return;
      }

      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;

      const notes = QuickNoteService.getByPatientId(patientId, limit, offset);
      res.status(200).json(notes);
    } catch (error) {
      console.error('[QuickNoteController.getByPatientId] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching patient quick notes',
      });
    }
  }

  /**
   * POST /api/quick-notes
   * Create a new quick note.
   */
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const parsedBody = createQuickNoteSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Validation Error',
          message: 'Invalid input data',
          details: parsedBody.error.issues,
        });
        return;
      }

      const patient = PatientService.getById(parsedBody.data.patient_id);
      if (patient && !canAccessPatient(req.user!, parsedBody.data.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para crear notas rápidas para este paciente',
        });
        return;
      }

      const createdNote = QuickNoteService.create(parsedBody.data);
      res.status(201).json(createdNote);
    } catch (error: any) {
      console.error('[QuickNoteController.create] Error:', error);
      if (error.message && error.message.includes('does not exist')) {
        res.status(400).json({
          error: 'Bad Request',
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while creating the quick note',
      });
    }
  }

  /**
   * POST /api/patients/:patientId/quick-notes
   * Create a quick note directly attached to a patient ID route parameter.
   */
  public static async createForPatient(req: Request, res: Response): Promise<void> {
    try {
      const patientId = parseInt(req.params.patientId, 10);
      if (isNaN(patientId) || patientId <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID in URL',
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
          message: 'No tienes permiso para crear notas rápidas para este paciente',
        });
        return;
      }

      const payload = { ...req.body, patient_id: patientId };
      const parsedBody = createQuickNoteSchema.safeParse(payload);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Validation Error',
          message: 'Invalid input data',
          details: parsedBody.error.issues,
        });
        return;
      }

      const createdNote = QuickNoteService.create(parsedBody.data);
      res.status(201).json(createdNote);
    } catch (error: any) {
      console.error('[QuickNoteController.createForPatient] Error:', error);
      if (error.message && error.message.includes('does not exist')) {
        res.status(400).json({
          error: 'Bad Request',
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while creating the quick note',
      });
    }
  }

  /**
   * PUT /api/quick-notes/:id
   * PATCH /api/quick-notes/:id
   * Update an existing quick note.
   */
  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid note ID',
        });
        return;
      }

      const existing = QuickNoteService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Quick note with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para modificar esta nota rápida',
        });
        return;
      }

      const parsedBody = updateQuickNoteSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Validation Error',
          message: 'Invalid input data',
          details: parsedBody.error.issues,
        });
        return;
      }

      const updated = QuickNoteService.update(id, parsedBody.data);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Quick note with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error) {
      console.error('[QuickNoteController.update] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while updating the quick note',
      });
    }
  }

  /**
   * DELETE /api/quick-notes/:id
   * Delete a quick note by ID.
   */
  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid note ID',
        });
        return;
      }

      const existing = QuickNoteService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Quick note with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para eliminar esta nota rápida',
        });
        return;
      }

      QuickNoteService.delete(id);

      res.status(200).json({
        message: 'Quick note deleted successfully',
        id,
      });
    } catch (error) {
      console.error('[QuickNoteController.delete] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while deleting the quick note',
      });
    }
  }
}
