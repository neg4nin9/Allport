import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import {
  findNotificationById,
  isNotificationParticipant,
} from '../../lib/notifications';
import {
  boolean,
  idParam,
  integer,
  isoDateTime,
  nullable,
  object,
  optional,
  parseParams,
  parseWith,
  readJsonBody,
  string,
} from '../../lib/validation';

const paramsSchema = object({ id: idParam() });

const updateNotificationSchema = object({
  title: optional(string({ trim: true, min: 1, max: 200 })),
  message: nullable(optional(string({ trim: true, allowEmpty: true, max: 2_000 }))),
  remind_at: optional(isoDateTime()),
  lead_days: optional(integer({ min: 0, max: 365 })),
  is_read: optional(boolean({ coerce: true })),
});

const CONTENT_FIELDS = ['title', 'message', 'remind_at', 'lead_days'] as const;

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const notification = await findNotificationById(db, id);
  // Un no participante recibe 404: no se revela la existencia del aviso.
  if (!notification || !isNotificationParticipant(notification, actor.id)) {
    throw notFound('La notificación solicitada no existe.');
  }

  return context.ok(notification);
});

const updateNotification: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const notification = await findNotificationById(db, id);
  if (!notification || !isNotificationParticipant(notification, actor.id)) {
    throw notFound('La notificación solicitada no existe.');
  }

  const raw = await readJsonBody(context.request);
  const rawObject =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const isSender = notification.sender_id === actor.id;
  const isRecipient = notification.recipient_id === actor.id;

  // El destinatario no puede editar contenido; se rechaza explícitamente en
  // lugar de ignorar los campos.
  if (!isSender && CONTENT_FIELDS.some((field) => hasOwn(rawObject, field))) {
    throw forbidden('Solo el emisor puede editar el contenido de la notificación.');
  }
  if (isSender && !isRecipient && hasOwn(rawObject, 'is_read')) {
    throw forbidden('Solo el destinatario puede marcar la notificación como leída.');
  }

  const body = parseWith(updateNotificationSchema, raw);
  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }

  let isRead = notification.is_read;
  let readAt = notification.read_at;
  if (body.is_read !== undefined) {
    isRead = body.is_read ? 1 : 0;
    readAt = isRead === 1
      ? (notification.read_at ?? new Date().toISOString())
      : null;
  }

  const message = hasOwn(rawObject, 'message')
    ? (body.message === '' ? null : (body.message ?? null))
    : notification.message;

  await db.run(
    `UPDATE notifications
     SET title = ?, message = ?, remind_at = ?, lead_days = ?, is_read = ?, read_at = ?
     WHERE id = ?`,
    [
      body.title ?? notification.title,
      message,
      body.remind_at ?? notification.remind_at,
      body.lead_days ?? notification.lead_days,
      isRead,
      readAt,
      id,
    ],
  );

  const updated = await findNotificationById(db, id);
  if (!updated) throw new Error('La notificación actualizada no se pudo leer.');

  return context.ok(updated);
});

export const onRequestPut = updateNotification;
export const onRequestPatch = updateNotification;

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const notification = await findNotificationById(db, id);
  if (!notification || !isNotificationParticipant(notification, actor.id)) {
    throw notFound('La notificación solicitada no existe.');
  }

  await db.run('DELETE FROM notifications WHERE id = ?', [id]);

  return context.deleted(id, 'Notificación eliminada correctamente');
});
