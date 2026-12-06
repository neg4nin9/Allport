/**
 * Archivos clínicos (Fase 9).
 *
 * Concentra las reglas del contrato (`docs/api-contract.md`, sección 9):
 *
 *   - allowlist de MIME/extensión y límite de 25 MiB;
 *   - nombre original saneado para mostrar y para la cabecera de descarga;
 *   - clave R2 no predecible (`patients/{id}/{uuid_v4}`) sin extensión;
 *   - metadatos en D1 y binario en un bucket R2 privado;
 *   - listados con el mismo alcance clínico que el resto de datos;
 *   - la clave R2 solo se expone a administradores;
 *   - consistencia R2/D1 con cola de limpieza para objetos huérfanos.
 *
 * Los binarios nunca se sirven con una URL pública: solo la ruta de descarga
 * autenticada devuelve el cuerpo tras comprobar el permiso del paciente.
 */

import type { AuthUser } from './auth';
import type { Database } from './db';
import type { ClinicalScope } from './patients';
import { patientAccessCondition, type PatientRow } from './patients';
import {
  badRequest,
  payloadTooLarge,
  serviceUnavailable,
  unsupportedMediaType,
} from './errors';

/** 25 MiB, igual que el `CHECK` de `patient_files.size`. */
export const MAX_FILE_BYTES = 26_214_400;

/** Margen para las partes y cabeceras del cuerpo multipart. */
export const MULTIPART_OVERHEAD_BYTES = 1_048_576;

export const MAX_FILENAME_LENGTH = 255;

/** Tipos permitidos: el MIME y la extensión deben coincidir. */
const MIME_EXTENSIONS: Record<string, readonly string[]> = {
  'application/pdf': ['pdf'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'application/msword': ['doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'text/plain': ['txt'],
};

/** Extensiones ejecutables o de script: se rechazan siempre. */
const BLOCKED_EXTENSIONS = new Set([
  'exe',
  'bat',
  'cmd',
  'sh',
  'php',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'py',
  'pl',
  'jar',
  'vbs',
  'ps1',
  'msi',
  'dll',
  'com',
  'scr',
]);

export interface PatientFileRow {
  id: number;
  patient_id: number;
  object_key: string;
  original_name: string;
  mime_type: string;
  size: number;
  uploaded_by_id: number | null;
  created_at: string;
}

/** Forma pública del contrato (sección 9.2). */
export interface PublicPatientFile {
  id: number;
  patient_id: number;
  /** Clave R2; solo presente para administradores. */
  filename?: string;
  original_name: string;
  mime_type: string;
  size: number;
  created_at: string;
}

export const PATIENT_FILE_SELECT = `
  SELECT f.id, f.patient_id, f.object_key, f.original_name, f.mime_type,
         f.size, f.uploaded_by_id, f.created_at
  FROM patient_files f
  JOIN patients p ON p.id = f.patient_id
`;

export interface PatientFileFilters {
  patientId?: number;
  /** Texto libre sobre el nombre original. */
  search?: string;
  limit: number;
  offset: number;
}

export interface PatientFileListResult {
  data: PatientFileRow[];
  total: number;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export function toPublicFile(row: PatientFileRow, actor: AuthUser): PublicPatientFile {
  const file: PublicPatientFile = {
    id: row.id,
    patient_id: row.patient_id,
    original_name: row.original_name,
    mime_type: row.mime_type,
    size: row.size,
    created_at: row.created_at,
  };
  if (actor.role === 'admin') file.filename = row.object_key;
  return file;
}

/** Listado filtrado por acceso al paciente, paciente y nombre original. */
export async function listPatientFiles(
  db: Database,
  scope: ClinicalScope,
  filters: PatientFileFilters,
): Promise<PatientFileListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const access = patientAccessCondition(scope);
  conditions.push(access.sql);
  params.push(...access.params);

  if (filters.patientId !== undefined) {
    conditions.push('f.patient_id = ?');
    params.push(filters.patientId);
  }
  if (filters.search) {
    const pattern = `%${escapeLike(filters.search)}%`;
    conditions.push(`f.original_name LIKE ? ESCAPE '\\'`);
    params.push(pattern);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM patient_files f
     JOIN patients p ON p.id = f.patient_id
     ${where}`,
    params,
  );
  const rows = await db.all<PatientFileRow>(
    `${PATIENT_FILE_SELECT}
     ${where}
     ORDER BY f.created_at DESC, f.id DESC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findPatientFileById(
  db: Database,
  id: number,
): Promise<PatientFileRow | null> {
  return db.first<PatientFileRow>(`${PATIENT_FILE_SELECT} WHERE f.id = ?`, [id]);
}

/** Solo el autor de la subida, el responsable del paciente o un admin. */
export function canDeleteFile(
  actor: AuthUser,
  patient: PatientRow,
  file: PatientFileRow,
): boolean {
  if (actor.role === 'admin') return true;
  if (actor.id === file.uploaded_by_id) return true;
  return patient.therapist_id === actor.id;
}

/** Nombre base sin rutas ni caracteres de control, conservando la extensión. */
export function normalizeUploadName(rawName: string): string {
  const withoutPath = rawName.split(/[\\/]/).pop() ?? 'archivo';
  let name = withoutPath.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (name.length === 0) name = 'archivo';

  if (name.length > MAX_FILENAME_LENGTH) {
    const dot = name.lastIndexOf('.');
    const extension = dot > 0 && name.length - dot <= 12 ? name.slice(dot) : '';
    name = name.slice(0, MAX_FILENAME_LENGTH - extension.length) + extension;
  }

  return name;
}

function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot < 0 || dot === name.length - 1) return '';
  return name.slice(dot + 1).toLowerCase();
}

function normalizeMimeType(value: string): string {
  return value.split(';')[0].trim().toLowerCase();
}

/** Valida tamaño, MIME y extensión; lanza 400, 413 o 415 según el caso. */
export function validateUpload(file: File): { name: string; mimeType: string } {
  if (file.size <= 0) {
    throw badRequest('El archivo está vacío.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw payloadTooLarge('El archivo supera el límite de 25 MiB.');
  }

  const name = normalizeUploadName(file.name || 'archivo');
  const extension = fileExtension(name);
  const mimeType = normalizeMimeType(file.type || '');

  if (BLOCKED_EXTENSIONS.has(extension)) {
    throw unsupportedMediaType('La extensión del archivo no está permitida.');
  }

  const allowedExtensions = MIME_EXTENSIONS[mimeType];
  if (!allowedExtensions || !allowedExtensions.includes(extension)) {
    throw unsupportedMediaType(
      'El tipo o la extensión del archivo no está permitido. Usa PDF, JPG, PNG, WEBP, DOC, DOCX o TXT.',
    );
  }

  return { name, mimeType };
}

/** Clave R2 no predecible, asociada al paciente y sin extensión. */
export function objectKeyFor(patientId: number): string {
  return `patients/${patientId}/${crypto.randomUUID()}`;
}

export function isFileLike(value: unknown): value is File {
  if (typeof File !== 'undefined' && value instanceof File) return true;
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { name?: unknown }).name === 'string' &&
    typeof (value as { size?: unknown }).size === 'number' &&
    typeof (value as { type?: unknown }).type === 'string' &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === 'function'
  );
}

/**
 * Lee un cuerpo multipart con `multipart/form-data`; rechaza otros tipos con
 * 415 y un cuerpo mal formado con 400. El tamaño declarado se comprueba antes
 * de construir el `FormData` para no cargar cuerpos enormes en memoria.
 */
export async function readMultipartForm(request: Request): Promise<FormData> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!/^multipart\/form-data(?:\s*;|$)/i.test(contentType)) {
    throw unsupportedMediaType('El Content-Type debe ser multipart/form-data.');
  }

  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > MAX_FILE_BYTES + MULTIPART_OVERHEAD_BYTES) {
      throw payloadTooLarge('El archivo supera el límite de 25 MiB.');
    }
  }

  try {
    return await request.formData();
  } catch {
    throw badRequest('El cuerpo multipart/form-data no es válido.');
  }
}

/** Exige exactamente un archivo en el campo `file`. */
export function uploadedFileFromForm(form: FormData): File {
  const entries = form.getAll('file');
  if (entries.length === 0) {
    throw badRequest("El archivo es obligatorio en el campo 'file'.");
  }
  if (entries.length > 1) {
    throw badRequest('Solo se permite un archivo por petición.');
  }
  const value = entries[0];
  if (!isFileLike(value)) {
    throw badRequest("El campo 'file' debe ser un archivo.");
  }
  return value;
}

/** Entero positivo del campo `patient_id` de un formulario multipart. */
export function patientIdFromForm(form: FormData): number {
  const value = form.get('patient_id');
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) {
    throw badRequest("El campo 'patient_id' es obligatorio y debe ser un entero.");
  }
  const patientId = Number(value.trim());
  if (!Number.isSafeInteger(patientId) || patientId < 1) {
    throw badRequest("El campo 'patient_id' es obligatorio y debe ser un entero.");
  }
  return patientId;
}

/**
 * Guarda el binario en R2 y los metadatos en D1. Si D1 falla, se elimina el
 * objeto recién subido; si ese borrado también falla, la clave queda en
 * `file_cleanup_queue` para reconciliación y se devuelve 503.
 */
export async function storePatientFile(
  db: Database,
  env: Env,
  actor: AuthUser,
  patientId: number,
  file: File,
): Promise<PatientFileRow> {
  const { name, mimeType } = validateUpload(file);
  const objectKey = objectKeyFor(patientId);

  try {
    await env.FILES.put(objectKey, file, { httpMetadata: { contentType: mimeType } });
  } catch {
    throw serviceUnavailable('No se pudo guardar el archivo. Inténtalo de nuevo más tarde.');
  }

  let id: number;
  try {
    const result = await db.run(
      `INSERT INTO patient_files
         (patient_id, object_key, original_name, mime_type, size, uploaded_by_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [patientId, objectKey, name, mimeType, file.size, actor.id],
    );
    id = Number(result.meta.last_row_id);
  } catch {
    await discardOrphan(db, env, objectKey);
    throw serviceUnavailable('No se pudo registrar el archivo. Inténtalo de nuevo más tarde.');
  }

  const row = await findPatientFileById(db, id);
  if (!row) {
    await discardOrphan(db, env, objectKey);
    throw serviceUnavailable('No se pudo registrar el archivo. Inténtalo de nuevo más tarde.');
  }

  return row;
}

async function discardOrphan(db: Database, env: Env, objectKey: string): Promise<void> {
  try {
    await env.FILES.delete(objectKey);
    return;
  } catch {
    // Se intenta registrar en la cola; si la propia D1 no responde, solo se
    // deja constancia del fallo sin incluir la clave en los logs.
  }

  try {
    await db.run(
      `INSERT OR IGNORE INTO file_cleanup_queue (object_key, reason)
       VALUES (?, 'd1_insert_failed')`,
      [objectKey],
    );
  } catch (queueError) {
    console.error({
      event: 'file_cleanup_queue_failed',
      error: queueError instanceof Error ? queueError.name : typeof queueError,
    });
  }
}

/** Elimina primero R2 y después D1 (contrato 9.11). */
export async function deletePatientFile(
  db: Database,
  env: Env,
  file: PatientFileRow,
): Promise<void> {
  try {
    await env.FILES.delete(file.object_key);
  } catch {
    throw serviceUnavailable(
      'No se pudo eliminar el archivo. La operación no se completó; inténtalo de nuevo.',
    );
  }

  await db.run('DELETE FROM patient_files WHERE id = ?', [file.id]);
}

/** Nombre seguro para la cabecera `Content-Disposition`. */
export function contentDisposition(name: string): string {
  const fallback = name
    .replace(/[\r\n"\\]/g, '_')
    .replace(/[^\x20-\x7E]/g, '_')
    .slice(0, MAX_FILENAME_LENGTH) || 'archivo';

  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );

  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

/** Cabeceras de la descarga autenticada (contrato 9.6). */
export function downloadHeaders(file: PatientFileRow): Headers {
  return new Headers({
    'Content-Type': file.mime_type,
    'Content-Length': String(file.size),
    'Content-Disposition': contentDisposition(file.original_name),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': 'sandbox',
  });
}
