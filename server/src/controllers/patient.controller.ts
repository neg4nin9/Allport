import { Request, Response } from 'express';
import { ZodError } from 'zod';
import { PatientService } from '../services/patient.service';
import {
  createPatientSchema,
  updatePatientSchema,
  patientQuerySchema,
  transferPatientSchema,
  sharePatientSchema,
} from '../schemas/patient.schema';
import {
  canAccessPatient,
  canManagePatientOwnership,
  getAssistantTutorId,
} from '../utils/authorization';

const STATUS_ERROR_LABELS: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
};

function parsePositiveId(rawId: string | undefined): number | null {
  if (!rawId || !/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function handleControllerError(
  res: Response,
  error: any,
  logContext: string,
  fallbackMessage: string
): void {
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
      error: STATUS_ERROR_LABELS[error.statusCode] ?? 'Error',
      message: error.message,
    });
    return;
  }

  console.error(`[${logContext}] Error:`, error);
  res.status(500).json({
    error: 'Internal Server Error',
    message: fallbackMessage,
  });
}

export class PatientController {
  /**
   * GET /api/patients
   * List all patients scoped by user role with optional search by name.
   */
  public static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const parsedQuery = patientQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid query parameters',
          details: parsedQuery.error.issues,
        });
        return;
      }

      const { search, limit, offset } = parsedQuery.data;
      const patients = PatientService.getAll(search, limit, offset, req.user);

      res.status(200).json(patients);
    } catch (error) {
      console.error('[PatientController.getAll] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching patients',
      });
    }
  }

  /**
   * GET /api/patients/:id
   * Get single patient by ID.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const patient = PatientService.getById(id);
      if (!patient) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para acceder a este paciente',
        });
        return;
      }

      res.status(200).json(patient);
    } catch (error) {
      console.error('[PatientController.getById] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching patient details',
      });
    }
  }

  /**
   * POST /api/patients
   * Create a new patient with Zod input validation and role-based therapist_id assignment.
   */
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const parseResult = createPatientSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for patient data',
          details: parseResult.error.issues,
        });
        return;
      }

      const user = req.user!;
      let resolvedTherapistId: number | null;

      if (user.role === 'admin') {
        if (parseResult.data.therapist_id !== undefined && parseResult.data.therapist_id !== null) {
          PatientService.validateTherapistUser(parseResult.data.therapist_id);
          resolvedTherapistId = parseResult.data.therapist_id;
        } else {
          resolvedTherapistId = user.id;
        }
      } else if (user.role === 'therapist') {
        resolvedTherapistId = user.id;
      } else {
        const tutorId = getAssistantTutorId(user.id);
        if (tutorId === null) {
          res.status(403).json({
            error: 'Forbidden',
            message: 'El asistente no tiene un terapeuta tutor asignado para crear pacientes',
          });
          return;
        }
        resolvedTherapistId = tutorId;
      }

      const newPatient = PatientService.create({
        ...parseResult.data,
        therapist_id: resolvedTherapistId,
      });
      res.status(201).json(newPatient);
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

      console.error('[PatientController.create] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while creating patient',
      });
    }
  }

  /**
   * PUT /api/patients/:id
   * Update an existing patient with Zod input validation.
   */
  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const existing = PatientService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para actualizar este paciente',
        });
        return;
      }

      const parseResult = updatePatientSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for update data',
          details: parseResult.error.issues,
        });
        return;
      }

      const updateData = { ...parseResult.data };
      if (req.user!.role !== 'admin') {
        delete updateData.therapist_id;
      } else if (updateData.therapist_id !== undefined && updateData.therapist_id !== null) {
        PatientService.validateTherapistUser(updateData.therapist_id);
      }

      const updated = PatientService.update(id, updateData);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(updated);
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

      console.error('[PatientController.update] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while updating patient',
      });
    }
  }

  /**
   * DELETE /api/patients/:id
   * Delete a patient by ID.
   */
  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const existing = PatientService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para eliminar este paciente',
        });
        return;
      }

      PatientService.delete(id);

      res.status(200).json({
        message: 'Patient deleted successfully',
        id,
      });
    } catch (error) {
      console.error('[PatientController.delete] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while deleting patient',
      });
    }
  }

  /**
   * GET /api/patients/:id/sharing
   * Returns ownership context (titular, active shares and candidate therapists).
   */
  public static async getSharingInfo(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const existing = PatientService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canManagePatientOwnership(req.user!, existing.therapist_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para administrar el acceso de este paciente',
        });
        return;
      }

      const info = PatientService.getSharingInfo(id);
      if (!info) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(info);
    } catch (error: any) {
      handleControllerError(
        res,
        error,
        'PatientController.getSharingInfo',
        'An error occurred while fetching patient sharing information'
      );
    }
  }

  /**
   * POST /api/patients/:id/transfer
   * Reassigns patient ownership to another therapist and logs audit entry.
   */
  public static async transfer(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const existing = PatientService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canManagePatientOwnership(req.user!, existing.therapist_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para transferir este paciente',
        });
        return;
      }

      const parseResult = transferPatientSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for transfer data',
          details: parseResult.error.issues,
        });
        return;
      }

      const result = PatientService.transfer(id, parseResult.data.therapist_id, req.user!.id);

      res.status(200).json({
        message: 'Paciente transferido correctamente',
        ...result,
      });
    } catch (error: any) {
      handleControllerError(
        res,
        error,
        'PatientController.transfer',
        'An error occurred while transferring patient'
      );
    }
  }

  /**
   * POST /api/patients/:id/share
   * Shares patient access with another therapist and logs audit entry.
   */
  public static async share(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const existing = PatientService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canManagePatientOwnership(req.user!, existing.therapist_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para compartir este paciente',
        });
        return;
      }

      const parseResult = sharePatientSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for share data',
          details: parseResult.error.issues,
        });
        return;
      }

      const result = PatientService.share(id, parseResult.data.therapist_id, req.user!.id);

      res.status(201).json({
        message: 'Paciente compartido correctamente',
        ...result,
      });
    } catch (error: any) {
      handleControllerError(
        res,
        error,
        'PatientController.share',
        'An error occurred while sharing patient'
      );
    }
  }

  /**
   * DELETE /api/patients/:id/share/:therapistId
   * Revokes shared patient access for a therapist.
   */
  public static async revokeShare(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID',
        });
        return;
      }

      const therapistId = parsePositiveId(req.params.therapistId);
      if (!therapistId) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid therapist ID',
        });
        return;
      }

      const existing = PatientService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${id} not found`,
        });
        return;
      }

      if (!canManagePatientOwnership(req.user!, existing.therapist_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para revocar el acceso compartido de este paciente',
        });
        return;
      }

      const revoked = PatientService.revokeShare(id, therapistId);
      if (!revoked) {
        res.status(404).json({
          error: 'Not Found',
          message: 'El acceso compartido no existe para este terapeuta',
        });
        return;
      }

      res.status(200).json({
        message: 'Acceso compartido revocado correctamente',
        patient_id: id,
        therapist_id: therapistId,
      });
    } catch (error: any) {
      handleControllerError(
        res,
        error,
        'PatientController.revokeShare',
        'An error occurred while revoking patient share'
      );
    }
  }
}
