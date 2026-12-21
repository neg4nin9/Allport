import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { notFound } from '../../lib/errors';
import { idParam, object, parseParams } from '../../lib/validation';

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const { id } = parseParams(context.params, object({ id: idParam() }));
  const result = await getDatabase(context.env).run(
    'DELETE FROM user_contacts WHERE user_id = ? AND contact_id = ?', [user.id, id],
  );
  if (!result.meta.changes) throw notFound('Contacto no encontrado.');
  return context.deleted(id, 'Contacto eliminado.');
});
