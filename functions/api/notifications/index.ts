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
  addDaysToDateOnly,
  clinicDayStartIso,
  clinicTimeZone,
  clinicToday,
} from '../../lib/time';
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
  daysAhead: optional(integer({ min: 1, max: 3_650, coerce: true })),
  unreadOnly: optional(boolean({ coerce: true })),
  ...paginationFields(200, 100),
});

const createNotificationSchema = object({
  type: string({ trim: true, min: 1, max: 50 }).default(DEFAULT_NOTIFICATION_TYPE),
  recipient_id: integer({ min: 1 }),
  title: string({ trim: true, min: 1, max: 200 }),
  message: nullable(optional(string({ trim: true, allowEmpty: true, max: 2_000 }))),
  remind_at: isoDateTime(),
  lead_days: integer({ min: 0, max: 365 }).default(3),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const query = parseQuery(context.request, listQuerySchema);

  let remindFrom: string | undefined;
  let remindBefore: string | undefined;
  if (query.daysAhead !== undefined) {
    const timeZone = clinicTimeZone(context.env);
    const today = clinicToday(timeZone);
    remindFrom = clinicDayStartIso(today, timeZone);
    remindBefore = clinicDayStartIso(addDaysToDateOnly(today, query.daysAhead), timeZone);
  }

  const db = getDatabase(context.env);
  const result = await listNotifications(db, actor.id, {
    type: query.type,
    scope: query.scope,
    remindFrom,
    remindBefore,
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

  const recipient = await findActiveRecipient(db, body.recipient_id);
  if (!recipient) {
    throw validationError([
      { path: 'recipient_id', message: 'El destinatario debe ser un miembro activo del equipo.' },
    ]);
  }

  // Un mensaje vacío o ausente se guarda como ausencia de mensaje.
  const message = body.message ? body.message : null;

  const result = await db.run(
    `INSERT INTO notifications
       (type, sender_id, recipient_id, title, message, remind_at, lead_days)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      body.type,
      actor.id,
      recipient.id,
      body.title,
      message,
      body.remind_at,
      body.lead_days,
    ],
  );

  const id = Number(result.meta.last_row_id);
  const notification = await findNotificationById(db, id);
  if (!notification) throw new Error('La notificación recién creada no se pudo leer.');

  return context.created(notification);
});
