import { Router } from 'express';
import { QuickNoteController } from '../controllers/quick-note.controller';
import { verifyToken } from '../middlewares/auth.middleware';

const router = Router();

// Protect all quick-note endpoints with JWT authentication
router.use(verifyToken);

// GET /api/quick-notes         – List notes with filters (patient_id, category_tag, search, limit, offset)
router.get('/', QuickNoteController.getAll);

// GET /api/quick-notes/:id     – Get single note by ID
router.get('/:id', QuickNoteController.getById);

// POST /api/quick-notes        – Create new quick note
router.post('/', QuickNoteController.create);

// PUT /api/quick-notes/:id     – Update quick note
router.put('/:id', QuickNoteController.update);

// PATCH /api/quick-notes/:id   – Partially update quick note
router.patch('/:id', QuickNoteController.update);

// DELETE /api/quick-notes/:id  – Delete quick note
router.delete('/:id', QuickNoteController.delete);

export default router;
