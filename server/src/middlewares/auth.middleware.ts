import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { COOKIE_NAME } from '../config/auth';
import { UserRole } from '../types/database';

/**
 * Middleware to verify JWT token from HttpOnly cookies or Bearer Authorization header.
 * Attaches decoded user payload to req.user.
 */
export const verifyToken = (req: Request, res: Response, next: NextFunction): void => {
  let token: string | undefined;

  // 1. Check HttpOnly cookie
  if (req.cookies && req.cookies[COOKIE_NAME]) {
    token = req.cookies[COOKIE_NAME];
  }

  // 2. Fallback to Authorization: Bearer <token> header
  if (!token && req.headers.authorization) {
    const authHeader = req.headers.authorization;
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }
  }

  if (!token) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'No authentication token provided',
    });
    return;
  }

  try {
    const decoded = AuthService.verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired authentication token',
    });
    return;
  }
};

/**
 * RBAC middleware to enforce role-based access control.
 * Can receive a single role or an array of permitted roles.
 */
export const checkRole = (roles: UserRole | UserRole[]) => {
  const allowedRoles = Array.isArray(roles) ? roles : [roles];

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Requires one of: [${allowedRoles.join(', ')}]`,
      });
      return;
    }

    next();
  };
};
