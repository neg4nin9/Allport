/**
 * Respuestas HTTP comunes (Fase 3).
 *
 * Centraliza:
 *   - el identificador de petición (`X-Request-Id` y `request_id`);
 *   - las cabeceras mínimas de toda respuesta de la API;
 *   - los envoltorios de éxito (recurso, creación, borrado y listado);
 *   - el envoltorio único de error, sin filtrar detalles internos;
 *   - `withApi`, que captura errores y normaliza la respuesta de una ruta.
 */

import { ApiError, isApiError } from './errors';

export interface ApiEnvironment {
  APP_ENV?: 'development' | 'staging' | 'production' | string;
}

export interface ResponseContext {
  requestId: string;
  env?: ApiEnvironment;
}

export interface ErrorContext extends ResponseContext {
  request?: Request;
}

export interface JsonResponseOptions extends ResponseContext {
  status?: number;
  headers?: HeadersInit;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

/**
 * Reutiliza un `X-Request-Id` entrante válido o genera uno nuevo. El valor
 * nunca se deriva de datos clínicos.
 */
export function requestIdFor(request: Request): string {
  const incoming = request.headers.get('X-Request-Id');
  if (incoming && REQUEST_ID_PATTERN.test(incoming)) return incoming;
  return `req_${crypto.randomUUID().replace(/-/g, '').toUpperCase()}`;
}

/** Cabeceras presentes en toda respuesta de la API. */
export function responseHeaders(context: ResponseContext): Headers {
  return new Headers({
    'X-Request-Id': context.requestId,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
  });
}

/** Respuesta JSON con las cabeceras comunes aplicadas. */
export function jsonResponse(body: unknown, options: JsonResponseOptions): Response {
  const headers = new Headers(options.headers);
  // Las cabeceras comunes se aplican al final para que ninguna ruta las
  // sobrescriba por accidente.
  responseHeaders(options).forEach((value, key) => headers.set(key, value));
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8');
  }

  return new Response(JSON.stringify(body), {
    status: options.status ?? 200,
    headers,
  });
}

/** 200 — recurso individual o cuerpo ya compuesto por la ruta. */
export function ok<T>(data: T, context: ResponseContext): Response {
  return jsonResponse(data, { ...context, status: 200 });
}

/** 201 — recurso creado. */
export function created<T>(data: T, context: ResponseContext): Response {
  return jsonResponse(data, { ...context, status: 201 });
}

/** 200 — confirmación de borrado con el ID eliminado. */
export function deleted(
  id: number,
  context: ResponseContext,
  message = 'Recurso eliminado correctamente',
): Response {
  return ok({ message, id }, context);
}

/** 200 — envoltorio uniforme de listados. */
export function paginated<T>(
  data: T[],
  total: number,
  limit: number,
  offset: number,
  context: ResponseContext,
): Response {
  const body: Paginated<T> = { data, total, limit, offset };
  return ok(body, context);
}

/**
 * Envoltorio único de error. Los `ApiError` conservan estado, etiqueta,
 * mensaje y `details` documentados; cualquier otro error se convierte en un
 * 500 genérico y solo se registra en logs.
 */
export function errorResponse(error: unknown, context: ErrorContext): Response {
  if (isApiError(error)) {
    // Un 500 construido a mano tampoco debe filtrar detalles en producción.
    const hideInternal = error.status === 500 && context.env?.APP_ENV === 'production';
    const body: Record<string, unknown> = {
      error: error.error,
      message: hideInternal
        ? 'Se produjo un error interno. Inténtalo de nuevo más tarde.'
        : error.message,
    };
    if (!hideInternal && error.details !== undefined) body.details = error.details;
    body.request_id = context.requestId;

    return jsonResponse(body, {
      requestId: context.requestId,
      env: context.env,
      status: error.status,
      headers: error.headers,
    });
  }

  logUnexpectedError(error, context);
  return jsonResponse(
    {
      error: 'Internal Server Error',
      message: 'Se produjo un error interno. Inténtalo de nuevo más tarde.',
      request_id: context.requestId,
    },
    { requestId: context.requestId, env: context.env, status: 500 },
  );
}

function logUnexpectedError(error: unknown, context: ErrorContext): void {
  const entry: Record<string, unknown> = {
    event: 'unhandled_api_error',
    request_id: context.requestId,
    error: error instanceof Error ? error.name : typeof error,
  };

  // En producción no se registran mensajes ni trazas: un error de D1 puede
  // contener SQL o valores clínicos. En desarrollo se conserva la traza.
  if (context.env?.APP_ENV !== 'production' && error instanceof Error) {
    entry.message = error.message;
    entry.stack = error.stack;
  }

  console.error(entry);
}

export interface ApiContext<E extends ApiEnvironment = ApiEnvironment> extends ResponseContext {
  request: Request;
  env: E;
  params: Record<string, string | string[]>;
  json<T>(body: T, options?: Omit<JsonResponseOptions, 'requestId' | 'env'>): Response;
  ok<T>(data: T): Response;
  created<T>(data: T): Response;
  deleted(id: number, message?: string): Response;
  paginated<T>(data: T[], total: number, limit: number, offset: number): Response;
}

export interface ApiEvent<E extends ApiEnvironment = ApiEnvironment> {
  request: Request;
  env: E;
  params?: Record<string, string | string[]>;
}

/**
 * Envuelve un handler de Pages Functions:
 *
 * ```ts
 * export const onRequestGet = withApi<Env>(({ ok }) => ok({ status: 'ok' }));
 * ```
 *
 * Captura `ApiError` y errores inesperados, añade `X-Request-Id` incluso a las
 * respuestas construidas a mano y garantiza el formato común de error.
 */
export function withApi<E extends ApiEnvironment>(
  handler: (context: ApiContext<E>) => Response | Promise<Response>,
): (event: ApiEvent<E>) => Promise<Response> {
  return async (event) => {
    const requestId = requestIdFor(event.request);
    const context: ApiContext<E> = {
      request: event.request,
      env: event.env,
      params: event.params ?? {},
      requestId,
      json: (body, options = {}) =>
        jsonResponse(body, { ...options, requestId, env: event.env }),
      ok: (data) => ok(data, { requestId, env: event.env }),
      created: (data) => created(data, { requestId, env: event.env }),
      deleted: (id, message) => deleted(id, { requestId, env: event.env }, message),
      paginated: (data, total, limit, offset) =>
        paginated(data, total, limit, offset, { requestId, env: event.env }),
    };

    try {
      const response = await handler(context);
      return ensureResponseHeaders(response, { requestId, env: event.env });
    } catch (error) {
      return errorResponse(error, { requestId, env: event.env, request: event.request });
    }
  };
}

/** Garantiza las cabeceras comunes si el handler devolvió un `Response` directo. */
function ensureResponseHeaders(response: Response, context: ResponseContext): Response {
  const headers = new Headers(response.headers);
  responseHeaders(context).forEach((value, key) => headers.set(key, value));

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export { ApiError };
