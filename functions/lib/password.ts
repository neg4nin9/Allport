/**
 * Contraseñas de usuario (Fase 4).
 *
 * Usa PBKDF2-SHA-256 mediante Web Crypto, disponible tanto en Workers como en
 * los scripts de Node. El formato almacenado es autocontenido y compatible con
 * `scripts/lib/password.mjs`:
 *
 *   pbkdf2_sha256$<iteraciones>$<salt base64url>$<hash base64url>
 *
 * Guardar los parámetros en el propio hash permite subir iteraciones o migrar
 * de algoritmo sin invalidar contraseñas existentes.
 */

const ALGORITHM = 'pbkdf2_sha256';
const ITERATIONS = 100_000;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const HASH_PATTERN = /^pbkdf2_sha256\$(\d{1,9})\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/;

const textEncoder = new TextEncoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function derive(
  password: string,
  salt: Uint8Array,
  iterations: number,
  length: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

/** Comparación de longitud constante para hashes derivados. */
function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

/** Calcula el hash almacenado de una contraseña en claro. */
export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(SALT_LENGTH);
  crypto.getRandomValues(salt);
  const hash = await derive(password, salt, ITERATIONS, KEY_LENGTH);
  return `${ALGORITHM}$${ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(hash)}`;
}

/** Verifica una contraseña contra el formato almacenado. Nunca lanza. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const match = HASH_PATTERN.exec(stored);
  if (!match) return false;

  const iterations = Number(match[1]);
  if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > 10_000_000) return false;

  const salt = base64UrlToBytes(match[2]);
  const expected = base64UrlToBytes(match[3]);
  if (!salt || !expected || salt.length === 0 || expected.length === 0 || expected.length > 128) {
    return false;
  }

  const actual = await derive(password, salt, iterations, expected.length);
  return constantTimeEqual(actual, expected);
}

/**
 * Política pública de contraseñas del contrato: 8–128 caracteres, al menos
 * una mayúscula y un dígito. Devuelve todos los problemas encontrados.
 */
export function passwordPolicyIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < 8 || password.length > 128) {
    issues.push('Debe tener entre 8 y 128 caracteres.');
  }
  if (!/[A-Z]/.test(password)) {
    issues.push('Debe incluir al menos una mayúscula.');
  }
  if (!/[0-9]/.test(password)) {
    issues.push('Debe incluir al menos un dígito.');
  }
  return issues;
}

/**
 * Hash de referencia para igualar el coste de un login con correo inexistente.
 * No corresponde a ninguna contraseña real.
 */
export const DUMMY_PASSWORD_HASH =
  'pbkdf2_sha256$100000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
