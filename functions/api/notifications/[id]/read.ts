import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { forbidden, notFound } from '../../../lib/errors';
import { requireAuth } from '../../../lib/auth';
import {
  findNotificationById,
  isNotificationParticipant,
} from '../../../lib/notifications';
import { idParam, object, parseParams } from '../../../lib/validation';

const paramsSchema = object({ id: idParam() });

export const onRequestPatch: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, paramsSchema);
  const db = getDatabase(context.env);

  const notification = await findNotificationById(db, id);
  if (!notification || !isNotificationParticipant(notification, actor.id)) {
    throw notFound('La notificación solicitada no existe.');
  }
  if (notification.recipient_id !== actor.id) {
    throw forbidden('Solo el destinatario puede marcar la notificación como leída.');
  }

  if (notification.is_read === 1) return context.ok(notification);

  await db.run(
    'UPDATE notifications SET is_read = 1, read_at = ? WHERE id = ?',
    [new Date().toISOString(), id],
  );

  const updated = await findNotificationById(db, id);
  if (!updated) throw new Error('La notificación actualizada no se pudo leer.');

  return context.ok(updated);
});
