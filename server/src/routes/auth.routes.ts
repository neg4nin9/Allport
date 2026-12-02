import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { verifyToken } from '../middlewares/auth.middleware';
import { loginRateLimiter } from '../middlewares/security.middleware';

const router = Router();

// Login is the only endpoint rate-limited here; skipped during tests.
if (process.env.NODE_ENV !== 'test') {
  router.post('/login', loginRateLimiter, AuthController.login);
} else {
  router.post('/login', AuthController.login);
}
router.post('/logout', AuthController.logout);
router.get('/me', verifyToken, AuthController.me);

export default router;
