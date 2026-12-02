import { Request, Response } from 'express';
import fs from 'fs';
import { PatientFileService } from '../services/patient-file.service';
import { PatientService } from '../services/patient.service';
import { fileQuerySchema, uploadFileFormSchema } from '../schemas/patient-file.schema';
import { canAccessPatient } from '../utils/authorization';

export class PatientFileController {
  /**
   * GET /api/files
   * List files with optional filters (patient_id, search, limit, offset).
   */
  public static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const parsedQuery = fileQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid query parameters',
          details: parsedQuery.error.issues,
        });
        return;
      }

      const files = PatientFileService.getAll(parsedQuery.data, req.user);
      res.status(200).json(files);
    } catch (error) {
      console.error('[PatientFileController.getAll] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching files',
      });
    }
  }

  /**
   * GET /api/files/:id
   * Get single file metadata by ID.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid file ID',
        });
        return;
      }

      const file = PatientFileService.getById(id);
      if (!file) {
        res.status(404).json({
          error: 'Not Found',
          message: `File with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, file.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para acceder a este archivo',
        });
        return;
      }

      res.status(200).json(file);
    } catch (error) {
      console.error('[PatientFileController.getById] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching the file metadata',
      });
    }
  }

  /**
   * GET /api/patients/:patientId/files
   * List all files associated with a specific patient.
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
          message: 'No tienes permiso para ver los archivos de este paciente',
        });
        return;
      }

      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
      const offset = req.query.offset ? parseInt(req.query.offset as string, 10) : 0;

      const files = PatientFileService.getByPatientId(patientId, limit, offset);
      res.status(200).json(files);
    } catch (error) {
      console.error('[PatientFileController.getByPatientId] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching patient files',
      });
    }
  }

  /**
   * POST /api/files/upload
   * Uploads a file with patient_id provided in the multipart body.
   */
  public static async upload(req: Request, res: Response): Promise<void> {
    const file = req.file;

    try {
      if (!file) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'No se ha proporcionado ningún archivo para subir (campo "file")',
        });
        return;
      }

      const parsedForm = uploadFileFormSchema.safeParse(req.body);
      if (!parsedForm.success) {
        // Clean up uploaded file if validation failed
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }

        res.status(400).json({
          error: 'Validation Error',
          message: 'El campo patient_id es obligatorio y debe ser un número entero',
          details: parsedForm.error.issues,
        });
        return;
      }

      const patient = PatientService.getById(parsedForm.data.patient_id);
      if (patient && !canAccessPatient(req.user!, parsedForm.data.patient_id)) {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para subir archivos a este paciente',
        });
        return;
      }

      const createdFile = PatientFileService.create({
        patient_id: parsedForm.data.patient_id,
        filename: file.filename,
        original_name: file.originalname,
        mime_type: file.mimetype,
        size: file.size,
        path: file.path,
      });

      res.status(201).json(createdFile);
    } catch (error: any) {
      // Remove temporary file on error
      if (file && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch (_) {}
      }

      console.error('[PatientFileController.upload] Error:', error);
      if (error.message && error.message.includes('does not exist')) {
        res.status(400).json({
          error: 'Bad Request',
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Ocurrió un error al procesar la subida del archivo',
      });
    }
  }

  /**
   * POST /api/patients/:patientId/files
   * Uploads a file directly attached to a patient ID route parameter.
   */
  public static async uploadForPatient(req: Request, res: Response): Promise<void> {
    const file = req.file;

    try {
      const patientId = parseInt(req.params.patientId, 10);
      if (isNaN(patientId) || patientId <= 0) {
        if (file && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid patient ID in URL',
        });
        return;
      }

      const patient = PatientService.getById(patientId);
      if (!patient) {
        if (file && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        res.status(404).json({
          error: 'Not Found',
          message: `Patient with ID ${patientId} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, patientId)) {
        if (file && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para subir archivos a este paciente',
        });
        return;
      }

      if (!file) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'No se ha proporcionado ningún archivo para subir (campo "file")',
        });
        return;
      }

      const createdFile = PatientFileService.create({
        patient_id: patientId,
        filename: file.filename,
        original_name: file.originalname,
        mime_type: file.mimetype,
        size: file.size,
        path: file.path,
      });

      res.status(201).json(createdFile);
    } catch (error: any) {
      if (file && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch (_) {}
      }

      console.error('[PatientFileController.uploadForPatient] Error:', error);
      if (error.message && error.message.includes('does not exist')) {
        res.status(400).json({
          error: 'Bad Request',
          message: error.message,
        });
        return;
      }

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Ocurrió un error al procesar la subida del archivo',
      });
    }
  }

  /**
   * GET /api/files/:id/download
   * Streams the physical file as an attachment download with its original name.
   */
  public static async download(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid file ID',
        });
        return;
      }

      const file = PatientFileService.getById(id);
      if (!file) {
        res.status(404).json({
          error: 'Not Found',
          message: `File with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, file.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para descargar este archivo',
        });
        return;
      }

      const physicalPath = PatientFileService.resolvePhysicalPath(file);
      if (!physicalPath || !fs.existsSync(physicalPath)) {
        res.status(404).json({
          error: 'Not Found',
          message: 'El archivo físico no se encuentra en el servidor',
        });
        return;
      }

      // Serve download with original filename
      res.download(physicalPath, file.original_name);
    } catch (error) {
      console.error('[PatientFileController.download] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Error al descargar el archivo',
      });
    }
  }

  /**
   * DELETE /api/files/:id
   * Deletes a file record and unlinks its physical file.
   */
  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid file ID',
        });
        return;
      }

      const file = PatientFileService.getById(id);
      if (!file) {
        res.status(404).json({
          error: 'Not Found',
          message: `File with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, file.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para eliminar este archivo',
        });
        return;
      }

      PatientFileService.delete(id);

      res.status(200).json({
        message: 'File deleted successfully',
        id,
      });
    } catch (error) {
      console.error('[PatientFileController.delete] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Error al eliminar el archivo',
      });
    }
  }
}
