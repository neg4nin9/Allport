/**
 * Validación común de la API (Fase 3).
 *
 * Un único sistema de esquemas valida cuerpos JSON, query strings y parámetros
 * de ruta. Las rutas declaran campos y reglas; este módulo se encarga de:
 *   - recopilar todos los errores con `path` y mensaje en español;
 *   - lanzar un `ApiError` 400 con `details` homogéneos;
 *   - limitar el cuerpo JSON a 1 MiB;
 *   - limitar `search` a 100 caracteres y la paginación a los máximos del
 *     endpoint.
 *
 * Ejemplo:
 *
 * ```ts
 * const body = await parseBody(request, object({
 *   email: email(),
 *   password: string({ min: 1, max: 128 }),
 * }));
 * const query = parseQuery(request, pagination(200, 50));
 * ```
 */

import {
  badRequest,
  payloadTooLarge,
  unsupportedMediaType,
  validationError,
  type ValidationIssue,
} from './errors';
import { MAX_JSON_BODY_BYTES, MAX_LIMIT, DEFAULT_LIMIT, MAX_SEARCH_LENGTH } from './limits';

export interface Schema<T> {
  parse(value: unknown, path: string, issues: ValidationIssue[]): T | undefined;
  optional(): Schema<T | undefined>;
  default(value: T): Schema<T>;
}

export type InferSchema<S> = S extends Schema<infer T> ? T : never;

type OptionalKeys<S extends Record<string, Schema<unknown>>> = {
  [K in keyof S]-?: undefined extends InferSchema<S[K]> ? K : never;
}[keyof S];

type RequiredKeys<S extends Record<string, Schema<unknown>>> = Exclude<keyof S, OptionalKeys<S>>;

export type ObjectOutput<S extends Record<string, Schema<unknown>>> = {
  [K in RequiredKeys<S>]: InferSchema<S[K]>;
} & {
  [K in OptionalKeys<S>]?: Exclude<InferSchema<S[K]>, undefined>;
};

type Parser<T> = (value: unknown, path: string, issues: ValidationIssue[]) => T | undefined;

function makeSchema<T>(parser: Parser<T>): Schema<T> {
  const schema: Schema<T> = {
    parse(value, path, issues) {
      if (value === undefined || value === null) {
        issues.push({ path, message: 'Este campo es obligatorio.' });
        return undefined;
      }
      return parser(value, path, issues);
    },
    optional() {
      return optional(schema);
    },
    default(defaultValue) {
      return withDefault(schema, defaultValue);
    },
  };
  return schema;
}

export function optional<T>(schema: Schema<T>): Schema<T | undefined> {
  return {
    parse(value, path, issues) {
      // En query strings, un parámetro opcional vacío equivale a no enviarlo.
      if (value === undefined || value === null || value === '') return undefined;
      return schema.parse(value, path, issues);
    },
    optional() {
      return this;
    },
    default(defaultValue) {
      return withDefault(this, defaultValue) as Schema<T | undefined>;
    },
  };
}

/** Permite `null` explícito además del valor validado. */
export function nullable<T>(schema: Schema<T>): Schema<T | null> {
  return {
    parse(value, path, issues) {
      if (value === null) return null;
      return schema.parse(value, path, issues);
    },
    optional() {
      return optional(this);
    },
    default(defaultValue) {
      return withDefault(this, defaultValue) as Schema<T | null>;
    },
  };
}

export function withDefault<T>(schema: Schema<T>, defaultValue: T): Schema<T> {
  return {
    parse(value, path, issues) {
      if (value === undefined || value === null || value === '') return defaultValue;
      return schema.parse(value, path, issues);
    },
    optional() {
      return optional(this);
    },
    default(nextDefault) {
      return withDefault(schema, nextDefault);
    },
  };
}

export interface ObjectOptions {
  /** Si es `true`, rechaza claves no declaradas. Por defecto se ignoran. */
  strict?: boolean;
}

/**
 * Esquema de objeto. Las claves no declaradas se ignoran (salvo `strict`), de
 * modo que los filtros desconocidos de la query no rompen el contrato.
 */
export function object<S extends Record<string, Schema<unknown>>>(
  shape: S,
  options: ObjectOptions = {},
): Schema<ObjectOutput<S>> {
  return makeSchema<ObjectOutput<S>>((value, path, issues) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      issues.push({ path, message: 'Debe ser un objeto.' });
      return undefined;
    }

    const input = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};

    if (options.strict) {
      for (const key of Object.keys(input)) {
        if (!(key in shape)) {
          issues.push({ path: path ? `${path}.${key}` : key, message: 'Campo no permitido.' });
        }
      }
    }

    for (const key of Object.keys(shape) as Array<keyof S & string>) {
      const fieldPath = path ? `${path}.${key}` : key;
      const parsed = shape[key].parse(input[key], fieldPath, issues);
      if (parsed !== undefined) output[key] = parsed;
    }

    return output as ObjectOutput<S>;
  });
}

export interface StringOptions {
  min?: number;
  max?: number;
  trim?: boolean;
  lowercase?: boolean;
  pattern?: RegExp;
  patternMessage?: string;
  allowEmpty?: boolean;
  default?: string;
}

export function string(options: StringOptions = {}): Schema<string> {
  const schema = makeSchema<string>((raw, path, issues) => {
    if (typeof raw !== 'string') {
      issues.push({ path, message: 'Debe ser un texto.' });
      return undefined;
    }

    let value = options.trim ? raw.trim() : raw;
    if (options.lowercase) value = value.toLowerCase();

    const min = options.allowEmpty ? (options.min ?? 0) : (options.min ?? 1);
    const max = options.max;

    if (value.length < min) {
      issues.push({
        path,
        message: min === 1 ? 'Este campo no puede estar vacío.' : `Debe tener al menos ${min} caracteres.`,
      });
      return undefined;
    }
    if (max !== undefined && value.length > max) {
      issues.push({ path, message: `Debe tener como máximo ${max} caracteres.` });
      return undefined;
    }
    if (options.pattern && !options.pattern.test(value)) {
      issues.push({
        path,
        message: options.patternMessage ?? 'El formato del valor no es válido.',
      });
      return undefined;
    }

    return value;
  });

  return options.default !== undefined ? schema.default(options.default) : schema;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function email(): Schema<string> {
  return string({
    trim: true,
    lowercase: true,
    max: 254,
    pattern: EMAIL_PATTERN,
    patternMessage: 'El formato del correo electrónico no es válido.',
  });
}

export interface IntegerOptions {
  min?: number;
  max?: number;
  /** Acepta números enteros enviados como texto (query strings y params). */
  coerce?: boolean;
  default?: number;
}

export function integer(options: IntegerOptions = {}): Schema<number> {
  const schema = makeSchema<number>((raw, path, issues) => {
    let value: number;

    if (typeof raw === 'number') {
      value = raw;
    } else if (options.coerce && typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) {
      value = Number(raw.trim());
    } else {
      issues.push({ path, message: 'Debe ser un número entero.' });
      return undefined;
    }

    if (!Number.isSafeInteger(value)) {
      issues.push({ path, message: 'Debe ser un número entero válido.' });
      return undefined;
    }
    if (options.min !== undefined && value < options.min) {
      issues.push({ path, message: `Debe ser mayor o igual que ${options.min}.` });
      return undefined;
    }
    if (options.max !== undefined && value > options.max) {
      issues.push({ path, message: `Debe ser menor o igual que ${options.max}.` });
      return undefined;
    }

    return value;
  });

  return options.default !== undefined ? schema.default(options.default) : schema;
}

export interface BooleanOptions {
  coerce?: boolean;
  default?: boolean;
}

export function boolean(options: BooleanOptions = {}): Schema<boolean> {
  const schema = makeSchema<boolean>((raw, path, issues) => {
    if (typeof raw === 'boolean') return raw;
    // Query strings y formularios envían el valor como texto. El contrato de
    // notificaciones acepta `true/false` y `1/0`.
    if (options.coerce && (raw === 'true' || raw === 'false' || raw === '1' || raw === '0')) {
      return raw === 'true' || raw === '1';
    }
    issues.push({ path, message: 'Debe ser verdadero o falso.' });
    return undefined;
  });

  return options.default !== undefined ? schema.default(options.default) : schema;
}

export function oneOf<const T extends readonly string[]>(
  values: T,
  options: { message?: string } = {},
): Schema<T[number]> {
  return makeSchema<T[number]>((raw, path, issues) => {
    if (typeof raw !== 'string') {
      issues.push({ path, message: 'Debe ser un texto.' });
      return undefined;
    }
    if (!values.includes(raw as T[number])) {
      issues.push({
        path,
        message: options.message ?? `Debe ser uno de: ${values.join(', ')}.`,
      });
      return undefined;
    }
    return raw as T[number];
  });
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|([+-])(\d{2}):(\d{2}))$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

/** Fecha sin hora `YYYY-MM-DD`, con comprobación real de calendario. */
export function dateOnly(): Schema<string> {
  return makeSchema<string>((raw, path, issues) => {
    if (typeof raw !== 'string') {
      issues.push({ path, message: 'Debe ser una fecha con formato YYYY-MM-DD.' });
      return undefined;
    }

    const match = DATE_ONLY_PATTERN.exec(raw);
    if (!match) {
      issues.push({ path, message: 'Debe ser una fecha con formato YYYY-MM-DD.' });
      return undefined;
    }

    const [, year, month, day] = match;
    if (!isValidCalendarDate(Number(year), Number(month), Number(day))) {
      issues.push({ path, message: 'La fecha no es válida.' });
      return undefined;
    }

    return raw;
  });
}

/**
 * Instante ISO 8601 con hora y zona explícita (`Z` o `±hh:mm`). Se normaliza
 * a UTC con milisegundos, tal como se almacena en D1.
 */
export function isoDateTime(): Schema<string> {
  return makeSchema<string>((raw, path, issues) => {
    if (typeof raw !== 'string') {
      issues.push({ path, message: 'Debe ser una fecha y hora en formato ISO 8601.' });
      return undefined;
    }

    const match = ISO_DATETIME_PATTERN.exec(raw);
    if (!match) {
      issues.push({ path, message: 'Debe ser una fecha y hora ISO 8601 con zona horaria (Z o ±hh:mm).' });
      return undefined;
    }

    const [, year, month, day, hour, minute, second = '0', , , offsetHour, offsetMinute] = match;
    if (
      !isValidCalendarDate(Number(year), Number(month), Number(day)) ||
      Number(hour) > 23 ||
      Number(minute) > 59 ||
      Number(second) > 59 ||
      (offsetHour !== undefined && (Number(offsetHour) > 23 || Number(offsetMinute) > 59))
    ) {
      issues.push({ path, message: 'La fecha y hora no son válidas.' });
      return undefined;
    }

    const parsed = Date.parse(raw);
    if (Number.isNaN(parsed)) {
      issues.push({ path, message: 'La fecha y hora no son válidas.' });
      return undefined;
    }

    return new Date(parsed).toISOString();
  });
}

/** Fecha `YYYY-MM-DD` o instante ISO; devuelve la forma normalizada. */
export function dateOrDateTime(): Schema<string> {
  return makeSchema<string>((raw, path, issues) => {
    if (typeof raw === 'string' && DATE_ONLY_PATTERN.test(raw)) {
      return dateOnly().parse(raw, path, issues);
    }
    return isoDateTime().parse(raw, path, issues);
  });
}

/** ID de recurso: entero positivo enviado como parámetro de ruta. */
export function idParam(): Schema<number> {
  return integer({ min: 1, coerce: true });
}

/** Búsqueda de texto: recortada, máximo 100 caracteres. */
export function search(): Schema<string | undefined> {
  return string({ trim: true, max: MAX_SEARCH_LENGTH }).optional();
}

export interface Pagination {
  limit: number;
  offset: number;
}

/**
 * Campos de paginación para combinar con otros filtros:
 *
 * ```ts
 * parseQuery(request, object({ search: search(), ...paginationFields(200, 50) }))
 * ```
 */
export function paginationFields(maxLimit = MAX_LIMIT, defaultLimit = DEFAULT_LIMIT) {
  if (!Number.isSafeInteger(defaultLimit) || defaultLimit < 1 || defaultLimit > maxLimit) {
    throw new RangeError('El límite por defecto debe estar entre 1 y el máximo del endpoint.');
  }
  if (!Number.isSafeInteger(maxLimit) || maxLimit < 1) {
    throw new RangeError('El límite máximo debe ser un entero positivo.');
  }

  return {
    limit: integer({ min: 1, max: maxLimit, coerce: true }).default(defaultLimit),
    offset: integer({ min: 0, coerce: true }).default(0),
  };
}

/** Paginación como esquema completo, para endpoints sin otros filtros. */
export function pagination(maxLimit = MAX_LIMIT, defaultLimit = DEFAULT_LIMIT): Schema<Pagination> {
  return object(paginationFields(maxLimit, defaultLimit));
}

/** Valida un valor ya leído y lanza un 400 con todos los detalles. */
export function parseWith<T>(schema: Schema<T>, value: unknown, path = ''): T {
  const issues: ValidationIssue[] = [];
  const parsed = schema.parse(value, path, issues);
  if (issues.length > 0) throw validationError(issues);
  return parsed as T;
}

export interface ReadJsonBodyOptions {
  maxBytes?: number;
  /** Si es `false`, la ausencia de cuerpo devuelve `undefined` sin error. */
  required?: boolean;
}

/**
 * Lee un cuerpo JSON con `Content-Type: application/json`, límite de tamaño y
 * JSON malformado convertidos en 415, 413 y 400 respectivamente.
 */
export async function readJsonBody(
  request: Request,
  options: ReadJsonBodyOptions = {},
): Promise<unknown> {
  const maxBytes = options.maxBytes ?? MAX_JSON_BODY_BYTES;
  const required = options.required ?? true;

  if (!request.body) {
    if (!required) return undefined;
    throw badRequest('El cuerpo JSON es obligatorio.');
  }

  const contentType = request.headers.get('Content-Type') ?? '';
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw unsupportedMediaType('El Content-Type debe ser application/json.');
  }

  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) throw payloadTooLarge();
  }

  const bytes = await readLimitedBytes(request.body, maxBytes);
  if (bytes.byteLength === 0) {
    if (!required) return undefined;
    throw badRequest('El cuerpo JSON no puede estar vacío.');
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw badRequest('El cuerpo JSON no es válido.', [
      { path: 'body', message: 'El JSON está mal formado.' },
    ]);
  }
}

async function readLimitedBytes(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw payloadTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/** Lee y valida el cuerpo JSON de una petición. */
export async function parseBody<T>(
  request: Request,
  schema: Schema<T>,
  options: ReadJsonBodyOptions = {},
): Promise<T> {
  const value = await readJsonBody(request, options);
  return parseWith(schema, value);
}

/**
 * Valida la query string. Los filtros desconocidos se ignoran; los declarados
 * con formato inválido devuelven 400. Los valores vacíos cuentan como ausencia
 * para los campos opcionales.
 */
export function parseQuery<T>(request: Request, schema: Schema<T>): T {
  const values: Record<string, string> = {};
  new URL(request.url).searchParams.forEach((value, key) => {
    if (!(key in values)) values[key] = value;
  });
  return parseWith(schema, values);
}

/** Valida los parámetros de ruta como un objeto de textos. */
export function parseParams<T>(
  params: Record<string, string | string[]>,
  schema: Schema<T>,
): T {
  const values: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    values[key] = Array.isArray(value) ? value[0] : value;
  }
  return parseWith(schema, values);
}
