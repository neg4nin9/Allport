import type { Database } from './db';

export const ACTIVITY_AUDIT_ENTITY_TYPES = [
  'auth', 'patient', 'session', 'appointment', 'quick_note',
  'file', 'user', 'share', 'goal',
] as const;
export type ActivityAuditEntityType = (typeof ACTIVITY_AUDIT_ENTITY_TYPES)[number];

export const ACTIVITY_AUDIT_ACTIONS = [
  'login_success', 'login_failed', 'logout', 'created', 'updated',
  'deleted', 'archived', 'restored', 'downloaded', 'exported',
  'shared', 'revoked', 'transferred', 'password_changed',
] as const;
export type ActivityAuditAction = (typeof ACTIVITY_AUDIT_ACTIONS)[number];

export interface ActivityAuditInput {
  actorId?: number | null;
  actorRole?: string | null;
  entityType: ActivityAuditEntityType;
  entityId?: number | null;
  patientId?: number | null;
  action: ActivityAuditAction;
  summary?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt?: string;
}

export interface ActivityAuditRow {
  id: number;
  actor_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  entity_type: ActivityAuditEntityType;
  entity_id: number | null;
  patient_id: number | null;
  patient_name: string | null;
  action: ActivityAuditAction;
  summary: string | null;
  metadata_json: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

const FORBIDDEN_METADATA_KEYS = new Set([
  'subjective', 'objective', 'assessment', 'plan', 'medical_history',
  'quick_notes', 'quick_note_content', 'password', 'password_hash',
  'content', 'old_value', 'new_value',
]);

function safeMetadata(metadata: Record<string, unknown> | null | undefined): string | null {
  if (!metadata) return null;
  const clean = JSON.stringify(metadata, (_key, value) =>
    FORBIDDEN_METADATA_KEYS.has(_key) ? undefined : value,
  );
  return clean.slice(0, 10_000);
}

export function requestIpAddress(request: Request): string | null {
  const value = request.headers.get('CF-Connecting-IP')?.trim();
  return value ? value.slice(0, 45) : null;
}

export function requestUserAgent(request: Request): string | null {
  const value = request.headers.get('User-Agent')?.trim();
  return value ? value.slice(0, 255) : null;
}

function resolveD1(db: D1Database | Database): D1Database {
  return 'raw' in db ? db.raw : db;
}

const INSERT_SQL = `
  INSERT INTO activity_audit_log
    (actor_id, actor_role, entity_type, entity_id, patient_id, action,
     summary, metadata_json, ip_address, user_agent, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

export function buildActivityAuditStatement(
  db: D1Database | Database,
  input: ActivityAuditInput,
): D1PreparedStatement {
  const d1 = resolveD1(db);
  return d1.prepare(INSERT_SQL).bind(
    input.actorId ?? null,
    input.actorRole ?? null,
    input.entityType,
    input.entityId ?? null,
    input.patientId ?? null,
    input.action,
    input.summary?.slice(0, 1000) ?? null,
    safeMetadata(input.metadata),
    input.ipAddress?.slice(0, 45) ?? null,
    input.userAgent?.slice(0, 255) ?? null,
    input.createdAt ?? new Date().toISOString(),
  );
}

export async function recordActivityAudit(
  db: D1Database | Database,
  input: ActivityAuditInput,
): Promise<void> {
  await resolveD1(db).prepare(INSERT_SQL).bind(
    input.actorId ?? null,
    input.actorRole ?? null,
    input.entityType,
    input.entityId ?? null,
    input.patientId ?? null,
    input.action,
    input.summary?.slice(0, 1000) ?? null,
    safeMetadata(input.metadata),
    input.ipAddress?.slice(0, 45) ?? null,
    input.userAgent?.slice(0, 255) ?? null,
    input.createdAt ?? new Date().toISOString(),
  ).run();
}

export function changedFieldNames(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  allowedFields: readonly string[],
): string[] {
  return allowedFields.filter((field) =>
    Object.prototype.hasOwnProperty.call(after, field) &&
    before[field] !== after[field],
  );
}
