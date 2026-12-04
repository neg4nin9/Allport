/**
 * Errores de la API (Fase 3).
 *
 * `ApiError` representa un error esperado con un estado HTTP y un envoltorio
 * estables. El renderizador de respuestas (`http.ts`) solo expone los campos
 * definidos aquí: nunca trazas, SQL, secretos ni datos internos.
 */

export type HttpErrorStatus = 400 | 401 | 403 | 404 | 409 | 413 | 415 | 429 | 500 | 503;

export interface ValidationIssue {
  path: string;
  message: string;
}

const ERROR_LABELS: Record<HttpErrorStatus, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  415: 'Unsupported Media Type',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

export interface ApiErrorOptions {
  message: string;
  details?: unknown;
  headers?: Record<string, string>;
  cause?: unknown;
}

/**
 * Error esperado de la API. El estado y la etiqueta (`error`) se derivan del
 * primer argumento, de modo que todas las rutas respondan igual.
 */
export class ApiError extends Error {
  readonly status: HttpErrorStatus;
  readonly error: string;
  readonly details?: unknown;
  readonly headers?: Record<string, string>;

  constructor(status: HttpErrorStatus, options: ApiErrorOptions) {
    super(options.message);
    if (options.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
    this.name = 'ApiError';
    this.status = status;
    this.error = ERROR_LABELS[status];
    this.details = options.details;
    this.headers = options.headers;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** 400 — JSON malformado, validación fallida o regla de negocio inválida. */
export function badRequest(message = 'La petición no es válida.', details?: unknown): ApiError {
  return new ApiError(400, { message, details });
}

/** 400 — Error de validación con una lista de campos inválidos. */
export function validationError(details: readonly ValidationIssue[]): ApiError {
  return badRequest('La petición contiene campos inválidos.', details);
}

/** 401 — Sin sesión válida o credenciales incorrectas. */
export function unauthorized(message = 'Debes iniciar sesión para acceder a este recurso.'): ApiError {
  return new ApiError(401, { message });
}

/** 403 — Sesión válida sin permiso para la operación o el recurso. */
export function forbidden(message = 'No tienes permiso para realizar esta operación.'): ApiError {
  return new ApiError(403, { message });
}

/** 404 — Recurso inexistente o no visible para el solicitante. */
export function notFound(message = 'El recurso solicitado no existe.'): ApiError {
  return new ApiError(404, { message });
}

/** 409 — Conflicto con otro recurso (duplicados, solapamientos, etc.). */
export function conflict(message = 'La operación entra en conflicto con otro recurso.', details?: unknown): ApiError {
  return new ApiError(409, { message, details });
}

/** 413 — Cuerpo o archivo por encima del límite permitido. */
export function payloadTooLarge(message = 'El cuerpo de la petición supera el límite permitido.'): ApiError {
  return new ApiError(413, { message });
}

/** 415 — `Content-Type` o formato del cuerpo no permitido. */
export function unsupportedMediaType(message = 'El formato del cuerpo no está permitido.'): ApiError {
  return new ApiError(415, { message });
}

/** 429 — Demasiadas peticiones o intentos de acceso. */
export function tooManyRequests(
  message = 'Demasiadas peticiones. Inténtalo de nuevo más tarde.',
  headers?: Record<string, string>,
): ApiError {
  return new ApiError(429, { message, headers });
}

/** 500 — Fallo inesperado. El detalle interno solo se registra en logs. */
export function internalServerError(message = 'Se produjo un error interno. Inténtalo de nuevo más tarde.'): ApiError {
  return new ApiError(500, { message });
}

/** 503 — Dependencia no disponible o mantenimiento. */
export function serviceUnavailable(
  message = 'El servicio no está disponible temporalmente.',
  headers?: Record<string, string>,
): ApiError {
  return new ApiError(503, { message, headers });
}
