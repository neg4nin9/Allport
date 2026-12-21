/**
 * Notificaciones y recordatorios (Fase 10).
 *
 * Concentra el acceso a la tabla `notifications` y las reglas del contrato
 * (`docs/api-contract.md`, secciones 2.3 y 10):
 *
 *   - solo las filas donde el usuario es emisor o destinatario son visibles;
 *   - el listado se filtra en SQL por participante, tipo, bandeja y no leídos;
 *   - la forma pública incluye los nombres de emisor y destinatario pero
 *     ningún otro dato interno.
 *
 * El acceso a una notificación ajena se trata como inexistente (`404`) para no
 * revelar su existencia.
 */

import type { Database } from './db';
import type { UserRole } from './auth';

export const DEFAULT_NOTIFICATION_TYPE = 'reminder';

/** Forma pública de notificación (contrato, sección 10). */
export interface NotificationRow {
  id: number;
  type: string;
  sender_id: number;
  recipient_id: number;
  title: string;
  message: string | null;
  remind_at: string;
  is_read: number;
  read_at: string | null;
  created_at: string;
  sender_name: string;
  recipient_name: string;
}

export interface NotificationRecipientRow {
  id: number;
  full_name: string;
  role: UserRole;
}

export const NOTIFICATION_SELECT = `
  SELECT n.id, n.type, n.sender_id, n.recipient_id, n.title, n.message,
         n.remind_at, n.is_read, n.read_at, n.created_at,
         s.full_name AS sender_name,
         r.full_name AS recipient_name
  FROM notifications n
  JOIN users s ON s.id = n.sender_id
  JOIN users r ON r.id = n.recipient_id
`;

export type NotificationScope = 'received' | 'sent' | 'all';

export interface NotificationFilters {
  type?: string;
  scope: NotificationScope;
  unreadOnly?: boolean;
  limit: number;
  offset: number;
}

export interface NotificationListResult {
  data: NotificationRow[];
  total: number;
}

/** Condición de participante según la bandeja solicitada. */
function participationCondition(
  actorId: number,
  scope: NotificationScope,
): { sql: string; params: number[] } {
  if (scope === 'received') {
    return { sql: 'n.recipient_id = ?', params: [actorId] };
  }
  if (scope === 'sent') {
    return { sql: 'n.sender_id = ?', params: [actorId] };
  }
  return {
    sql: '(n.sender_id = ? OR n.recipient_id = ?)',
    params: [actorId, actorId],
  };
}

/** Listado visible para el actor, con los filtros documentados. */
export async function listNotifications(
  db: Database,
  actorId: number,
  filters: NotificationFilters,
): Promise<NotificationListResult> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  const participant = participationCondition(actorId, filters.scope);
  conditions.push(participant.sql);
  params.push(...participant.params);

  if (filters.type !== undefined) {
    conditions.push('n.type = ?');
    params.push(filters.type);
  }
  if (filters.unreadOnly) {
    conditions.push('n.is_read = 0');
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const count = await db.first<{ total: number }>(
    `SELECT COUNT(*) AS total FROM notifications n ${where}`,
    params,
  );
  const rows = await db.all<NotificationRow>(
    `${NOTIFICATION_SELECT}
     ${where}
     ORDER BY n.is_read ASC, n.remind_at ASC, n.id DESC
     LIMIT ? OFFSET ?`,
    [...params, filters.limit, filters.offset],
  );

  return { data: rows, total: Number(count?.total ?? 0) };
}

export async function findNotificationById(
  db: Database,
  id: number,
): Promise<NotificationRow | null> {
  return db.first<NotificationRow>(`${NOTIFICATION_SELECT} WHERE n.id = ?`, [id]);
}

/** Indica si el usuario es emisor o destinatario de la fila. */
export function isNotificationParticipant(
  notification: Pick<NotificationRow, 'sender_id' | 'recipient_id'>,
  userId: number,
): boolean {
  return notification.sender_id === userId || notification.recipient_id === userId;
}

/**
 * Destinatarios activos del usuario, sus contactos y sus asistentes asignados.
 */
export async function listNotificationRecipients(
  db: Database,
  actorId: number,
): Promise<NotificationRecipientRow[]> {
  return db.all<NotificationRecipientRow>(
    `SELECT u.id, u.full_name, u.role
     FROM users u
     WHERE u.is_active = 1 AND (
       u.id = ? OR
       EXISTS (SELECT 1 FROM user_contacts c WHERE c.user_id = ? AND c.contact_id = u.id) OR
       (u.role = 'assistant' AND u.tutor_id = ? AND
        EXISTS (SELECT 1 FROM users tutor WHERE tutor.id = ? AND tutor.role = 'therapist'))
     )
     ORDER BY CASE u.role
                WHEN 'therapist' THEN 0
                WHEN 'assistant' THEN 1
                WHEN 'admin' THEN 2
                ELSE 3
              END,
              u.full_name ASC,
              u.id ASC`,
    [actorId, actorId, actorId, actorId],
  );
}

/** Destinatario existente y activo, o `null` si no es un miembro válido. */
export async function findActiveRecipient(
  db: Database,
  actorId: number,
  id: number,
): Promise<{ id: number } | null> {
  const recipients = await listNotificationRecipients(db, actorId);
  return recipients.find((recipient) => recipient.id === id) ?? null;
}
