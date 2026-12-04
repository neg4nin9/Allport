/**
 * Autenticación por cookie de sesión (Fase 4).
 *
 * Reglas del contrato:
 *   - cookie `allport_session`, HttpOnly, Path=/ y SameSite=Strict en
 *     producción (Lax en desarrollo), Secure solo en producción;
 *   - el token se envía únicamente en la cookie; en D1 se guarda su hash SHA-256;
 *   - cada petición protegida comprueba expiración, revocación y que el usuario
 *     siga existiendo y activo;
 *   - los roles se comprueban con helpers reutilizables (`requireAdmin`).
 */

import { getDatabase, type Database } from './db';
import { forbidden, unauthorized } from './errors';
import type { ApiContext } from './http';

export const SESSION_COOKIE_NAME = 'allport_session';
export const SESSION_MAX_AGE_SECONDS = 86_400;
const SESSION_TOKEN_BYTES = 32;
const textEncoder = new TextEncoder();

export type UserRole = 'admin' | 'therapist' | 'assistant';
export const USER_ROLES: readonly UserRole[] = ['admin', 'therapist', 'assistant'];

export interface PublicUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  tutor_id: number | null;
  tutor_name: string | null;
  created_at: string;
}

export interface AuthUser extends PublicUser {
  /** Identificador de la fila de `auth_sessions`, para revocaciones selectivas. */
  session_id: number;
}

interface AuthSessionRow {
  session_id: number;
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  tutor_id: number | null;
  tutor_name: string | null;
  created_at: string;
}

export interface AuthEnvironment {
  DB: D1Database;
  APP_ENV?: string;
}

type AuthContextLike = {
  request: Request;
  env: Pick<AuthEnvironment, 'DB' | 'APP_ENV'>;
};

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function newSessionToken(): string {
  const bytes = new Uint8Array(SESSION_TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

/** Hash determinista del token; el token en claro nunca se persiste. */
export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(token));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (const byte of bytes) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

/** Extrae la cookie de sesión sin lanzar ante cabeceras mal formadas. */
export function readSessionToken(request: Request): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const value = part.slice(separator + 1).trim();
    // Un token válido es base64url de 32 bytes (43 caracteres).
    if (/^[A-Za-z0-9_-]{43}$/.test(value)) return value;
  }

  return null;
}

function cookieAttributes(env: Pick<AuthEnvironment, 'APP_ENV'>): string {
  const production = env.APP_ENV === 'production';
  return `HttpOnly; Path=/; SameSite=${production ? 'Strict' : 'Lax'}${production ? '; Secure' : ''}`;
}

export function sessionCookie(
  token: string,
  env: Pick<AuthEnvironment, 'APP_ENV'>,
): string {
  return `${SESSION_COOKIE_NAME}=${token}; ${cookieAttributes(env)}; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function clearedSessionCookie(env: Pick<AuthEnvironment, 'APP_ENV'>): string {
  return `${SESSION_COOKIE_NAME}=; ${cookieAttributes(env)}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

/** Crea una sesión nueva y devuelve su token en claro (solo para la cookie). */
export async function createSession(
  db: Database,
  userId: number,
  env: Pick<AuthEnvironment, 'APP_ENV'>,
): Promise<{ token: string; expiresAt: string }> {
  const token = newSessionToken();
  const tokenHash = await hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

  await db.run(
    `INSERT INTO auth_sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [userId, tokenHash, expiresAt],
  );

  // Limpieza oportunista de sesiones caducadas de este usuario.
  await db.run(
    `DELETE FROM auth_sessions
     WHERE user_id = ? AND expires_at <= ?`,
    [userId, new Date().toISOString()],
  );

  return { token, expiresAt };
}

/** Revoca una sesión concreta. Es idempotente. */
export async function revokeSession(db: Database, sessionId: number): Promise<void> {
  await db.run(
    `UPDATE auth_sessions SET revoked_at = ?
     WHERE id = ? AND revoked_at IS NULL`,
    [new Date().toISOString(), sessionId],
  );
}

/** Revoca todas las sesiones de un usuario, opcionalmente conservando una. */
export async function revokeUserSessions(
  db: Database,
  userId: number,
  exceptSessionId?: number,
): Promise<void> {
  if (exceptSessionId !== undefined) {
    await db.run(
      `UPDATE auth_sessions SET revoked_at = ?
       WHERE user_id = ? AND revoked_at IS NULL AND id <> ?`,
      [new Date().toISOString(), userId, exceptSessionId],
    );
    return;
  }

  await db.run(
    `UPDATE auth_sessions SET revoked_at = ?
     WHERE user_id = ? AND revoked_at IS NULL`,
    [new Date().toISOString(), userId],
  );
}

/** Resuelve la sesión de la petición; `null` si no hay una válida. */
export async function authenticate(request: Request, env: Pick<AuthEnvironment, 'DB'>): Promise<AuthUser | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  const db = getDatabase(env);
  const tokenHash = await hashSessionToken(token);
  const row = await db.first<AuthSessionRow>(
    `SELECT s.id AS session_id,
            u.id, u.email, u.full_name, u.role, u.tutor_id,
            t.full_name AS tutor_name, u.created_at
     FROM auth_sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN users t ON t.id = u.tutor_id
     WHERE s.token_hash = ?
       AND s.revoked_at IS NULL
       AND s.expires_at > ?
       AND u.is_active = 1`,
    [tokenHash, new Date().toISOString()],
  );

  return row ?? null;
}

/** Exige sesión válida o lanza 401. */
export async function requireAuth(context: AuthContextLike): Promise<AuthUser> {
  const user = await authenticate(context.request, context.env);
  if (!user) throw unauthorized();
  return user;
}

/** Exige uno de los roles indicados o lanza 403. */
export function requireRole(user: AuthUser, roles: readonly UserRole[]): void {
  if (!roles.includes(user.role)) {
    throw forbidden('No tienes permiso para realizar esta operación.');
  }
}

/** Atajo de las operaciones administrativas del contrato. */
export function requireAdmin(user: AuthUser): void {
  requireRole(user, ['admin']);
}

/** Forma pública: nunca incluye hash ni datos de sesión. */
export function toPublicUser(user: AuthUser | PublicUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    tutor_id: user.tutor_id,
    tutor_name: user.tutor_name,
    created_at: user.created_at,
  };
}

/** Contexto de autenticación compatible con `withApi`. */
export type AuthApiContext = ApiContext<AuthEnvironment>;
