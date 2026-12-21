import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { listNotificationRecipients } from '../../lib/notifications';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const db = getDatabase(context.env);
  const recipients = await listNotificationRecipients(db, actor.id);

  return context.ok(recipients);
});
