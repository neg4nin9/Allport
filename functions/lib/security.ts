/**
 * Cabeceras de seguridad y CORS (Fase 12).
 *
 * - `applySecurityHeaders`: añade las cabeceras del contrato §1.7 a cualquier
 *   `Headers`; en producción incluye HSTS, CSP y Permissions-Policy.
 * - `corsHeaders`: devuelve las cabeceras CORS para una allowlist por entorno;
 *   si el origen no está en la lista no se emite ninguna cabecera CORS.
 * - `handleCorsPreflightOrNull`: responde a OPTIONS si procede, o devuelve
 *   `null` para que el handler normal continúe.
 *
 * Por defecto (mismo origen) no se emite `Access-Control-Allow-Origin`.
 * Solo se activa si `CORS_ORIGINS` está definida en el entorno.
 */

export interface SecurityEnvironment {
  APP_ENV?: string;
  /** Lista de orígenes permitidos separados por coma, p. ej. `https://app.allport.mx`. */
  CORS_ORIGINS?: string;
}

const CSP_PRODUCTION =
  "default-src 'self'; " +
  "script-src 'self'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; " +
  "font-src 'self'; " +
  "connect-src 'self'; " +
  "frame-ancestors 'none'; " +
  "base-uri 'self'; " +
  "form-action 'self'";

/** Añade las cabeceras de seguridad del contrato §1.7 a un objeto `Headers`. */
export function applySecurityHeaders(headers: Headers, env: SecurityEnvironment): void {
  const production = env.APP_ENV === 'production';

  if (production) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    headers.set('Content-Security-Policy', CSP_PRODUCTION);
    headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  }
}

/** Parsea la allowlist de orígenes del entorno. */
function allowedOrigins(env: SecurityEnvironment): string[] {
  if (!env.CORS_ORIGINS) return [];
  return env.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/**
 * Devuelve las cabeceras CORS si el origen está en la allowlist, o `null` si
 * no se debe emitir CORS (mismo origen o origen no permitido).
 */
export function corsHeaders(
  request: Request,
  env: SecurityEnvironment,
): Record<string, string> | null {
  const origins = allowedOrigins(env);
  if (origins.length === 0) return null;

  const origin = request.headers.get('Origin') ?? '';
  if (!origins.includes(origin)) return null;

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Request-Id',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/**
 * Si la petición es un preflight OPTIONS y el origen está en la allowlist,
 * devuelve una respuesta 204. En caso contrario devuelve `null`.
 */
export function handleCorsPreflightOrNull(
  request: Request,
  env: SecurityEnvironment,
): Response | null {
  if (request.method !== 'OPTIONS') return null;
  const cors = corsHeaders(request, env);
  if (!cors) return null;

  return new Response(null, { status: 204, headers: cors });
}
