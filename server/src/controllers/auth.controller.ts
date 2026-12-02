import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { COOKIE_NAME, getAuthCookieOptions } from '../config/auth';
import { LoginRequestBody } from '../types/auth';

export class AuthController {
  /**
   * POST /api/auth/login
   * Validates credentials, issues JWT in HttpOnly cookie, and returns user data.
   */
  public static async login(req: Request<{}, {}, LoginRequestBody>, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Both email and password are required',
        });
        return;
      }

      const user = AuthService.validateCredentials(email, password);
      if (!user) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid email or password',
        });
        return;
      }

      // Generate JWT
      const token = AuthService.generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
      });

      // Set HttpOnly cookie
      res.cookie(COOKIE_NAME, token, getAuthCookieOptions());

      res.status(200).json({
        message: 'Login successful',
        user,
        token,
      });
    } catch (error) {
      console.error('[AuthController.login] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred during login',
      });
    }
  }

  /**
   * POST /api/auth/logout
   * Clears the authentication HttpOnly cookie.
   */
  public static async logout(_req: Request, res: Response): Promise<void> {
    try {
      const cookieOptions = getAuthCookieOptions();
      res.clearCookie(COOKIE_NAME, {
        httpOnly: cookieOptions.httpOnly,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        path: cookieOptions.path,
      });

      res.status(200).json({
        message: 'Logout successful',
      });
    } catch (error) {
      console.error('[AuthController.logout] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred during logout',
      });
    }
  }

  /**
   * GET /api/auth/me
   * Returns current authenticated user profile.
   */
  public static async me(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Authentication required',
        });
        return;
      }

      const user = AuthService.getUserById(req.user.id);
      if (!user) {
        res.status(404).json({
          error: 'Not Found',
          message: 'User not found in system',
        });
        return;
      }

      res.status(200).json({
        user,
      });
    } catch (error) {
      console.error('[AuthController.me] Error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'An error occurred fetching profile',
      });
    }
  }
}
