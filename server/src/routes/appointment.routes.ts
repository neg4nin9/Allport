import { Router } from 'express';
import { AppointmentController } from '../controllers/appointment.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Protect all appointment endpoints with JWT authentication
router.use(verifyToken);

// GET /api/appointments              – List appointments with filters (startDate, endDate, patient_id, therapist_id, status)
router.get('/', AppointmentController.getAll);

// GET /api/appointments/:id          – Get single appointment by ID
router.get('/:id', AppointmentController.getById);

// POST /api/appointments             – Create a new appointment
router.post('/', AppointmentController.create);

// PUT /api/appointments/:id          – Update appointment
router.put('/:id', AppointmentController.update);

// PATCH /api/appointments/:id        – Partially update appointment
router.patch('/:id', AppointmentController.update);

// PATCH /api/appointments/:id/status – Update appointment status only
router.patch('/:id/status', AppointmentController.updateStatus);

// DELETE /api/appointments/:id       – Delete an appointment
router.delete('/:id', AppointmentController.delete);

export default router;
