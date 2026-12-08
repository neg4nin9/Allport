import type { User as AuthUser, UserRole } from './auth';

export interface User extends AuthUser {
  tutor_id?: number | null;
  tutor_name?: string | null;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  tutor_id?: number | null;
}

export interface UpdateUserPayload {
  email?: string;
  full_name?: string;
  role?: UserRole;
  tutor_id?: number | null;
}

export interface ChangePasswordPayload {
  current_password?: string;
  new_password: string;
  confirm_password: string;
}

export interface DeleteAccountPayload {
  current_password: string;
}
