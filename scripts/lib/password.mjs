import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';

const ALGORITHM = 'pbkdf2_sha256';
const ITERATIONS = 100_000;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

/**
 * Formato almacenado:
 *   pbkdf2_sha256$<iteraciones>$<salt base64url>$<hash base64url>
 *
 * Es un formato autocontenido que permite migrar de parámetro sin romper
 * contraseñas existentes. Web Crypto en Workers admite PBKDF2-SHA-256 con
 * 100 000 iteraciones, así que la fase de autenticación puede verificar el
 * mismo formato sin dependencias nativas.
 */
export function hashPassword(password) {
  const salt = randomBytes(SALT_LENGTH);
  const hash = pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256');
  return `${ALGORITHM}$${ITERATIONS}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyPassword(password, stored) {
  const parts = String(stored).split('$');
  if (parts.length !== 4 || parts[0] !== ALGORITHM) return false;

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations <= 0) return false;

  const salt = Buffer.from(parts[2], 'base64url');
  const expected = Buffer.from(parts[3], 'base64url');
  if (salt.length === 0 || expected.length === 0) return false;

  const actual = pbkdf2Sync(password, salt, iterations, expected.length, 'sha256');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Política administrativa: 12–128 caracteres, al menos una mayúscula y un
 * dígito. La política pública de usuarios (fase 4) exige 8–128; el primer
 * administrador usa una política más estricta por ser una cuenta privilegiada.
 */
export function validateAdminPassword(password) {
  if (typeof password !== 'string') return 'La contraseña es obligatoria.';
  if (password.length < 12 || password.length > 128) {
    return 'La contraseña debe tener entre 12 y 128 caracteres.';
  }
  if (!/[A-Z]/.test(password)) return 'La contraseña debe incluir al menos una mayúscula.';
  if (!/[0-9]/.test(password)) return 'La contraseña debe incluir al menos un dígito.';
  return null;
}
