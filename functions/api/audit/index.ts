import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest } from '../../lib/errors';
import { requireAdmin, requireAuth } from '../../lib/auth';
import type { ActivityAuditRow } from '../../lib/activity-audit';

function positiveInteger(value: string | null, fallback: number, max: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function decodeCursor(cursor: string | null): { createdAt: string; id: number } | null {
  if (!cursor) return null;
  try {
    const decoded = atob(cursor);
    const separator = decoded.lastIndexOf(':');
    if (separator < 0) return null;
    const createdAt = decoded.slice(0, separator);
    const id = Number(decoded.slice(separator + 1));
    if (!createdAt || !Number.isInteger(id) || id < 1) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  requireAdmin(actor);

  const db = getDatabase(context.env);
  const url = new URL(context.request.url);
  const params = url.searchParams;
  const limit = positiveInteger(params.get('limit'), 50, 200);
  const actorId = params.get('actorId');
  const entityType = params.get('entityType');
  const action = params.get('action');
  const patientId = params.get('patientId');
  const from = params.get('from');
  const to = params.get('to');
  const cursorValue = params.get('cursor');
  const beforeCreatedAt = params.get('beforeCreatedAt');
  const beforeId = params.get('beforeId');

  const conditions: string[] = [];
  const values: Array<string | number> = [];

  if (actorId) {
    if (!/^\d+$/.test(actorId)) throw badRequest('actorId debe ser un identificador numérico.');
    conditions.push('l.actor_id = ?');
    values.push(Number(actorId));
  }
  if (entityType) {
    conditions.push('l.entity_type = ?');
    values.push(entityType);
  }
  if (action) {
    conditions.push('l.action = ?');
    values.push(action);
  }
  if (patientId) {
    if (!/^\d+$/.test(patientId)) throw badRequest('patientId debe ser un identificador numérico.');
    conditions.push('l.patient_id = ?');
    values.push(Number(patientId));
  }
  if (from) {
    conditions.push('l.created_at >= ?');
    values.push(from);
  }
  if (to) {
    conditions.push('l.created_at <= ?');
    values.push(to);
  }

  let cursor = decodeCursor(cursorValue);
  if (!cursor && beforeCreatedAt && beforeId) {
    const id = Number(beforeId);
    if (Number.isInteger(id) && id > 0) cursor = { createdAt: beforeCreatedAt, id };
  }
  if (cursor) {
    conditions.push('(l.created_at < ? OR (l.created_at = ? AND l.id < ?))');
    values.push(cursor.createdAt, cursor.createdAt, cursor.id);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const items = await db.all<ActivityAuditRow>(
    `SELECT l.id, l.actor_id, u.full_name AS actor_name, u.email AS actor_email,
            l.actor_role, l.entity_type, l.entity_id, l.patient_id,
            CASE
              WHEN p.id IS NULL THEN NULL
              ELSE trim(p.first_name || ' ' || p.last_name)
            END AS patient_name,
            l.action, l.summary, l.metadata_json, l.ip_address, l.user_agent, l.created_at
     FROM activity_audit_log l
     LEFT JOIN users u ON u.id = l.actor_id
     LEFT JOIN patients p ON p.id = l.patient_id
     ${where}
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT ?`,
    [...values, limit + 1],
  );

  const hasMore = items.length > limit;
  const pageItems = hasMore ? items.slice(0, limit) : items;
  const last = pageItems[pageItems.length - 1];
  const nextCursor = hasMore && last
    ? btoa(`${last.created_at}:${last.id}`)
    : null;

  if (params.get('format') === 'csv' || params.get('export') === 'csv') {
    const header = [
      'id', 'created_at', 'actor_id', 'actor_name', 'actor_role',
      'entity_type', 'entity_id', 'patient_id', 'patient_name',
      'action', 'summary', 'metadata_json', 'ip_address', 'user_agent',
    ];
    const rows = pageItems.map((row) => [
      row.id, row.created_at, row.actor_id, row.actor_name, row.actor_role,
      row.entity_type, row.entity_id, row.patient_id, row.patient_name,
      row.action, row.summary, row.metadata_json, row.ip_address, row.user_agent,
    ].map(csvEscape).join(','));
    const csv = [header.map(csvEscape).join(','), ...rows].join('\r\n');
    return new Response('\uFEFF' + csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="actividad-audit.csv"',
        'Cache-Control': 'private, no-store, max-age=0',
      },
    });
  }

  return context.ok({
    data: pageItems,
    limit,
    nextCursor,
    hasMore,
  });
});
