import { Router } from 'express';
import { PatientController } from '../controllers/patient.controller';
import { SessionController } from '../controllers/session.controller';
import { AppointmentController } from '../controllers/appointment.controller';
import { QuickNoteController } from '../controllers/quick-note.controller';
import { PatientFileController } from '../controllers/patient-file.controller';
import { uploadSingleFile } from '../middlewares/upload.middleware';
import { verifyToken, checkRole } from '../middlewares/auth.middleware';

const router = Router();

// Protect all patient endpoints with JWT authentication
router.use(verifyToken);

router.get('/', PatientController.getAll);
router.get('/:id', PatientController.getById);
router.post('/', PatientController.create);
router.put('/:id', PatientController.update);
router.delete('/:id', checkRole(['admin']), PatientController.delete);
router.post('/:id/transfer', PatientController.transfer);
router.post('/:id/share', PatientController.share);
router.get('/:id/sharing', PatientController.getSharingInfo);
router.delete('/:id/share/:therapistId', PatientController.revokeShare);

// Nested routes
router.get('/:patientId/sessions', SessionController.getByPatientId);
router.get('/:patientId/appointments', AppointmentController.getByPatientId);
router.get('/:patientId/quick-notes', QuickNoteController.getByPatientId);
router.post('/:patientId/quick-notes', QuickNoteController.createForPatient);
router.get('/:patientId/files', PatientFileController.getByPatientId);
router.post('/:patientId/files', uploadSingleFile, PatientFileController.uploadForPatient);

export default router;
