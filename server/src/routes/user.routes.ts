import { Router, Request, Response, NextFunction } from 'express';
import { UserController } from '../controllers/user.controller';
import { verifyToken, checkRole } from '../middlewares/auth.middleware';

const router = Router();

/**
 * Allows the authenticated user to change their own password, or an admin to
 * change anyone's password. Any other combination is rejected with 403.
 */
const checkSelfOrAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication required',
    });
    return;
  }

  const targetId = /^\d+$/.test(req.params.id ?? '') ? Number(req.params.id) : NaN;
  const isSelf = Number.isSafeInteger(targetId) && req.user.id === targetId;

  if (isSelf || req.user.role === 'admin') {
    next();
    return;
  }

  res.status(403).json({
    error: 'Forbidden',
    message: 'Solo puedes cambiar tu propia contraseña',
  });
};

// All user endpoints require a valid JWT
router.use(verifyToken);

// Self-service (or admin) password change — declared before the admin guard
router.put('/:id/password', checkSelfOrAdmin, UserController.changePassword);

// Remaining endpoints are restricted to administrators
router.get('/', checkRole('admin'), UserController.getAll);
router.get('/:id', checkRole('admin'), UserController.getById);
router.post('/', checkRole('admin'), UserController.create);
router.put('/:id', checkRole('admin'), UserController.update);
router.delete('/:id', checkRole('admin'), UserController.remove);

export default router;
