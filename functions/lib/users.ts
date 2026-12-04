/**
 * Consultas de usuarios compartidas (Fase 4).
 *
 * Mantiene la forma pública del contrato (sin `password_hash` ni estado de
 * sesión) y concentra búsqueda, orden y paginación del listado.
 */

import type { Database } from './db';
import type { PublicUser, UserRole } from './auth';

export interface UserRow {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  tutor_id: number | null;
  tutor_name: string | null;
  created_at: string;
}

export interface UserWithAuthRow extends UserRow {
  password_hash: string;
  is_active: number;
}

export const USER_PUBLIC_SELECT = `
  SELECT u.id, u.email, u.full_name, u.role, u.tutor_id,
         t.full_name AS tutor_name, u.created_at
  FROM users u
  LEFT JOIN users t ON t.id = u.tutor_id
`;

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    tutor_id: row.tutor_id,
    tutor_name: row.tutor_name,
    created_at: row.created_at,
  };
}

export async function findUserById(db: Database, id: number): Promise<UserRow | null> {
  return db.first<UserRow>(`${USER_PUBLIC_SELECT} WHERE u.id = ?`, [id]);
}

/** Incluye hash únicamente para el login y el cambio de contraseña. */
export async function findUserForLogin(db: Database, email: string): Promise<UserWithAuthRow | null> {
  return db.first<UserWithAuthRow>(
    `SELECT u.id, u.email, u.full_name, u.role, u.tutor_id,
            t.full_name AS tutor_name, u.created_at,
            u.password_hash, u.is_active
     FROM users u
     LEFT JOIN users t ON t.id = u.tutor_id
     WHERE u.email = ? COLLATE NOCASE`,
    [email],
  );
}

export async function findUserWithAuthById(
  db: Database,
  id: number,
): Promise<UserWithAuthRow | null> {
  return db.first<UserWithAuthRow>(
    `SELECT u.id, u.email, u.full_name, u.role, u.tutor_id,
            t.full_name AS tutor_name, u.created_at,
            u.password_hash, u.is_active
     FROM users u
     LEFT JOIN users t ON t.id = u.tutor_id
     WHERE u.id = ?`,
    [id],
  );
}

export async function emailInUse(db: Database, email: string, exceptId?: number): Promise<boolean> {
  const row = exceptId === undefined
    ? await db.first<{ id: number }>('SELECT id FROM users WHERE email = ? COLLATE NOCASE LIMIT 1', [email])
    : await db.first<{ id: number }>(
      'SELECT id FROM users WHERE email = ? COLLATE NOCASE AND id <> ? LIMIT 1',
      [email, exceptId],
    );
  return row !== null;
}

/** Tutor válido: terapeuta activo y distinto del propio usuario. */
export async function findActiveTherapist(
  db: Database,
  tutorId: number,
): Promise<{ id: number } | null> {
  return db.first<{ id: number }>(
    `SELECT id FROM users
     WHERE id = ? AND role = 'therapist' AND is_active = 1`,
    [tutorId],
  );
}

export interface UserFilters {
  search?: string;
  role?: UserRole;
  limit: number;
  offset: number;
}

export interface UserListResult {
  data: PublicUser[];
  total: number;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export async function listUsers(db: Database, filters: UserFilters): Promise<UserListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.search) {
    const pattern = `%${escapeLike(filters.search)}%`;
    conditions.push("(u.full_name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }

  if (filters.role) {
    conditions.push('u.role = ?');
    params.push(filters.role);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total FROM users u ${where}`,
    params,
  );
  const rows = await db.all<UserRow>(
    `${USER_PUBLIC_SELECT}
     ${where}
     ORDER BY u.full_name ASC, u.id ASC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return {
    data: rows.map(toPublicUser),
    total: Number(count?.total ?? 0),
  };
}

/** Detecta la violación de unicidad de email sin exponer detalles de D1. */
export function isEmailUniqueViolation(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /UNIQUE constraint failed: users\.email/i.test(message);
}
