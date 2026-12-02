import { Router } from 'express';
import { SessionController } from '../controllers/session.controller';
import { verifyToken, checkRole } from '../middlewares/auth.middleware';

const router = Router();

// Protect all session endpoints with JWT authentication
router.use(verifyToken);

// GET /api/sessions              – List sessions (filterable by patient_id, therapist_id, date range)
router.get('/', SessionController.getAll);

// GET /api/sessions/:id          – Get single session by ID
router.get('/:id', SessionController.getById);

// POST /api/sessions             – Create a new SOAP session
router.post('/', checkRole(['admin', 'therapist']), SessionController.create);

// PUT /api/sessions/:id          – Update session SOAP fields
router.put('/:id', checkRole(['admin', 'therapist']), SessionController.update);

// DELETE /api/sessions/:id       – Delete a session
router.delete('/:id', checkRole(['admin']), SessionController.delete);

export default router;
