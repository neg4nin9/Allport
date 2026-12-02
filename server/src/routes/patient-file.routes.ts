import { Router } from 'express';
import { PatientFileController } from '../controllers/patient-file.controller';
import { uploadSingleFile } from '../middlewares/upload.middleware';
import { verifyToken, checkRole } from '../middlewares/auth.middleware';

const router = Router();

// Protect all file endpoints with JWT authentication
router.use(verifyToken);

// GET /api/files                     – List files with filters (patient_id, search, limit, offset)
router.get('/', PatientFileController.getAll);

// GET /api/files/patient/:patientId  – List files for a specific patient
router.get('/patient/:patientId', PatientFileController.getByPatientId);

// GET /api/files/:id                 – Get file metadata by ID
router.get('/:id', PatientFileController.getById);

// GET /api/files/:id/download        – Download physical file
router.get('/:id/download', PatientFileController.download);

// POST /api/files/upload             – Upload file (multipart/form-data)
router.post('/upload', uploadSingleFile, PatientFileController.upload);

// DELETE /api/files/:id              – Delete file record and physical file
router.delete('/:id', checkRole(['admin', 'therapist']), PatientFileController.delete);

export default router;
