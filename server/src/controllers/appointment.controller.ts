import { Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppointmentService } from '../services/appointment.service';
import { PatientService } from '../services/patient.service';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  updateAppointmentStatusSchema,
  appointmentQuerySchema,
} from '../schemas/appointment.schema';
import { canAccessPatient, getAssistantTutorId } from '../utils/authorization';

export class AppointmentController {
  /**
   * GET /api/appointments
   * List appointments with optional filters:
   * patient_id, therapist_id, status, startDate, endDate.
   */
  public static async getAll(req: Request, res: Response): Promise<void> {
    try {
      const parsedQuery = appointmentQuerySchema.safeParse(req.query);
      if (!parsedQuery.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid query parameters',
          details: parsedQuery.error.issues,
        });
        return;
      }

      const appointments = AppointmentService.getAll(parsedQuery.data, req.user);
      res.status(200).json(appointments);
    } catch (error) {
      console.error('[AppointmentController.getAll] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching appointments',
      });
    }
  }

  /**
   * GET /api/appointments/:id
   * Get single appointment details by ID.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid appointment ID',
        });
        return;
      }

      const appointment = AppointmentService.getById(id);
      if (!appointment) {
        res.status(404).json({
          error: 'Not Found',
          message: `Appointment with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, appointment.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para acceder a esta cita',
        });
        return;
      }

      res.status(200).json(appointment);
    } catch (error) {
      console.error('[AppointmentController.getById] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching appointment details',
      });
    }
  }

  /**
   * GET /api/patients/:patientId/appointments
   * List all appointments for a specific patient.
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
          message: 'No tienes permiso para ver las citas de este paciente',
        });
        return;
      }

      const appointments = AppointmentService.getByPatientId(patientId);
      res.status(200).json(appointments);
    } catch (error) {
      console.error('[AppointmentController.getByPatientId] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while fetching patient appointments',
      });
    }
  }

  /**
   * POST /api/appointments
   * Create a new appointment / calendar event.
   * Default therapist_id is resolved from req.user role (or tutor_id for assistants).
   */
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      let resolvedTherapistId: number | undefined;

      if (user.role === 'admin') {
        resolvedTherapistId = req.body.therapist_id ?? user.id;
      } else if (user.role === 'therapist') {
        resolvedTherapistId = user.id;
      } else {
        resolvedTherapistId = getAssistantTutorId(user.id) ?? undefined;
      }

      const bodyWithTherapist = {
        ...req.body,
        therapist_id: resolvedTherapistId,
      };

      const parseResult = createAppointmentSchema.safeParse(bodyWithTherapist);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for appointment data',
          details: parseResult.error.issues,
        });
        return;
      }

      const data = parseResult.data;
      const patient = PatientService.getById(data.patient_id);
      if (patient && !canAccessPatient(user, data.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para crear citas para este paciente',
        });
        return;
      }

      if (user.role === 'assistant' && !resolvedTherapistId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'El asistente no tiene un terapeuta tutor asignado',
        });
        return;
      }

      const therapistId = data.therapist_id ?? user.id;

      const newAppointment = AppointmentService.create({
        patient_id: data.patient_id,
        therapist_id: therapistId,
        title: data.title,
        start_datetime: data.start_datetime,
        end_datetime: data.end_datetime,
        status: data.status,
        type_color: data.type_color,
        notes: data.notes,
      });
      res.status(201).json(newAppointment);
    } catch (error: any) {
      if (error instanceof ZodError) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed',
          details: error.issues,
        });
        return;
      }

      if (error?.message && error.message.includes('does not exist')) {
        res.status(400).json({
          error: 'Bad Request',
          message: error.message,
        });
        return;
      }

      console.error('[AppointmentController.create] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while creating the appointment',
      });
    }
  }

  /**
   * PUT /api/appointments/:id
   * PATCH /api/appointments/:id
   * Update fields on an existing appointment.
   */
  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid appointment ID',
        });
        return;
      }

      const existing = AppointmentService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Appointment with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para modificar esta cita',
        });
        return;
      }

      const parseResult = updateAppointmentSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Validation failed for appointment update data',
          details: parseResult.error.issues,
        });
        return;
      }

      const updateData = { ...parseResult.data };
      if (updateData.patient_id !== undefined && updateData.patient_id !== existing.patient_id) {
        const targetPatient = PatientService.getById(updateData.patient_id);
        if (targetPatient && !canAccessPatient(req.user!, updateData.patient_id)) {
          res.status(403).json({
            error: 'Forbidden',
            message: 'No tienes permiso para reasignar la cita a este paciente',
          });
          return;
        }
      }

      if (req.user!.role !== 'admin') {
        delete updateData.therapist_id;
      }

      const updated = AppointmentService.update(id, updateData);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Appointment with ID ${id} not found`,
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

      if (
        error?.message &&
        (error.message.includes('does not exist') || error.message.includes('posterior o igual'))
      ) {
        res.status(400).json({
          error: 'Bad Request',
          message: error.message,
        });
        return;
      }

      console.error('[AppointmentController.update] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while updating the appointment',
      });
    }
  }

  /**
   * PATCH /api/appointments/:id/status
   * Dedicated endpoint to update just appointment status.
   */
  public static async updateStatus(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid appointment ID',
        });
        return;
      }

      const existing = AppointmentService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Appointment with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para actualizar el estado de esta cita',
        });
        return;
      }

      const parseResult = updateAppointmentStatusSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid status value',
          details: parseResult.error.issues,
        });
        return;
      }

      const updated = AppointmentService.updateStatus(id, parseResult.data.status);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Appointment with ID ${id} not found`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error) {
      console.error('[AppointmentController.updateStatus] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while updating appointment status',
      });
    }
  }

  /**
   * DELETE /api/appointments/:id
   * Delete an appointment by ID.
   */
  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid appointment ID',
        });
        return;
      }

      const existing = AppointmentService.getById(id);
      if (!existing) {
        res.status(404).json({
          error: 'Not Found',
          message: `Appointment with ID ${id} not found`,
        });
        return;
      }

      if (!canAccessPatient(req.user!, existing.patient_id)) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'No tienes permiso para eliminar esta cita',
        });
        return;
      }

      AppointmentService.delete(id);

      res.status(200).json({
        message: 'Appointment deleted successfully',
        id,
      });
    } catch (error) {
      console.error('[AppointmentController.delete] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred while deleting the appointment',
      });
    }
  }
}
