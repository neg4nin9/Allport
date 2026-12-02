import { Request } from 'express';
import { UserRole, UserSafe } from './database';

export interface JwtUserPayload {
  id: number;
  email: string;
  role: UserRole;
  full_name: string;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
}

export interface LoginRequestBody {
  email?: string;
  password?: string;
}

export interface LoginResponse {
  message: string;
  user: UserSafe;
  token: string;
}
