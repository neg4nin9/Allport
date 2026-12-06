/**
 * Rate limiting en memoria (Fase 12).
 *
 * ## Decisión de arquitectura
 *
 * Cloudflare Pages Functions no expone Durable Objects ni Workers KV como
 * bindings de primera clase en el plan gratuito/estándar de Pages. La solución
 * distribuida recomendada (Durable Objects) requiere un Worker independiente o
 * el plan Workers Paid.
 *
 * Para esta fase se implementa un rate limiter **en memoria por instancia**:
 *
 * - Correcto para entornos de desarrollo y staging con una sola instancia.
 * - En producción con múltiples instancias cada una mantiene su propio
 *   contador; el límite efectivo es `N × límite_configurado`. Esto es
 *   aceptable como primera capa de defensa; se documenta la limitación.
 * - Para producción con límite estricto distribuido, migrar a un Worker con
 *   Durable Objects y llamarlo desde Pages Functions vía `fetch` interno.
 *
 * ## Uso
 *
 * ```ts
 * // Login: 5 intentos fallidos / 15 min por IP+email
 * checkLoginRateLimit(request, email);   // lanza 429 si excede
 * recordLoginFailure(request, email);    // llamar solo si el intento falló
 * clearLoginAttempts(request, email);    // llamar al autenticar con éxito
 *
 * // API general: 300 peticiones / minuto por session token hash
 * checkApiRateLimit(sessionKey);         // lanza 429 si excede
 * ```
 */

import { tooManyRequests } from './errors';

interface Bucket {
  count: number;
  resetAt: number;
}

const store = new Map<string, Bucket>();

/** Limpia entradas caducadas para evitar crecimiento ilimitado del Map. */
function evict(): void {
  const now = Date.now();
  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key);
  }
}

function check(key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  let bucket = store.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    store.set(key, bucket);
    // Evicción oportunista cada 500 entradas nuevas.
    if (store.size % 500 === 0) evict();
  }

  bucket.count += 1;

  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    throw tooManyRequests(
      'Demasiadas peticiones. Inténtalo de nuevo más tarde.',
      { 'Retry-After': String(retryAfter) },
    );
  }
}

// ── Login ────────────────────────────────────────────────────────────────────

const LOGIN_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 min

function loginKey(request: Request, email: string): string {
  const ip = request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown';
  return `login:${ip}:${email.toLowerCase()}`;
}

/**
 * Comprueba si la IP+email ha superado el límite de intentos fallidos.
 * Lanza 429 si se excede; no incrementa el contador (usar `recordLoginFailure`).
 */
export function checkLoginRateLimit(request: Request, email: string): void {
  const key = loginKey(request, email);
  const now = Date.now();
  const bucket = store.get(key);
  if (bucket && bucket.resetAt > now && bucket.count >= LOGIN_LIMIT) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    throw tooManyRequests(
      'Demasiadas peticiones. Inténtalo de nuevo más tarde.',
      { 'Retry-After': String(retryAfter) },
    );
  }
}

/** Registra un intento de login fallido. */
export function recordLoginFailure(request: Request, email: string): void {
  check(loginKey(request, email), LOGIN_LIMIT, LOGIN_WINDOW_MS);
}

/** Limpia los intentos de login tras autenticación exitosa. */
export function clearLoginAttempts(request: Request, email: string): void {
  store.delete(loginKey(request, email));
}

// ── API general ──────────────────────────────────────────────────────────────

const API_LIMIT = 300;
const API_WINDOW_MS = 60 * 1000; // 1 min

/**
 * Comprueba el límite general de la API por clave de sesión (hash del token).
 * La clave debe ser opaca (nunca el token en claro).
 */
export function checkApiRateLimit(sessionKey: string): void {
  check(`api:${sessionKey}`, API_LIMIT, API_WINDOW_MS);
}

// ── Subidas ──────────────────────────────────────────────────────────────────

const UPLOAD_LIMIT = 20;
const UPLOAD_WINDOW_MS = 60 * 60 * 1000; // 1 hora

/** Comprueba el límite de subidas por usuario (20 archivos / hora). */
export function checkUploadRateLimit(userId: number): void {
  check(`upload:${userId}`, UPLOAD_LIMIT, UPLOAD_WINDOW_MS);
}
