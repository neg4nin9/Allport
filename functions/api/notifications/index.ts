import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { validationError } from '../../lib/errors';
import { requireAuth } from '../../lib/auth';
import {
  DEFAULT_NOTIFICATION_TYPE,
  findActiveRecipient,
  findNotificationById,
  listNotifications,
} from '../../lib/notifications';
import {
  boolean,
  integer,
  isoDateTime,
  nullable,
  object,
  oneOf,
  optional,
  paginationFields,
  parseBody,
  parseQuery,
  string,
} from '../../lib/validation';

const NOTIFICATION_SCOPES = ['received', 'sent', 'all'] as const;

const listQuerySchema = object({
  type: optional(string({ trim: true, min: 1, max: 50 })),
  scope: oneOf(NOTIFICATION_SCOPES).default('received'),
  unreadOnly: optional(boolean({ coerce: true })),
  ...paginationFields(200, 100),
});

const createNotificationSchema = object({
  type: string({ trim: true, min: 1, max: 50 }).default(DEFAULT_NOTIFICATION_TYPE),
  recipient_id: integer({ min: 1 }),
  title: string({ trim: true, min: 1, max: 200 }),
  message: nullable(optional(string({ trim: true, allowEmpty: true, max: 2_000 }))),
  scheduled_at: isoDateTime(),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const query = parseQuery(context.request, listQuerySchema);

  const db = getDatabase(context.env);
  const result = await listNotifications(db, actor.id, {
    type: query.type,
    scope: query.scope,
    unreadOnly: query.unreadOnly,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const body = await parseBody(context.request, createNotificationSchema);
  const db = getDatabase(context.env);

  const recipient = await findActiveRecipient(db, actor.id, body.recipient_id);
  if (!recipient) {
    throw validationError([
      { path: 'recipient_id', message: 'El destinatario ya no está disponible.' },
    ]);
  }

  // Un mensaje vacío o ausente se guarda como ausencia de mensaje.
  const message = body.message ? body.message : null;

  const result = await db.run(
    `INSERT INTO notifications
       (type, sender_id, recipient_id, title, message, scheduled_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      body.type,
      actor.id,
      recipient.id,
      body.title,
      message,
      body.scheduled_at,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const notification = await findNotificationById(db, id);
  if (!notification) throw new Error('La notificación recién creada no se pudo leer.');

  return context.created(notification);
});
