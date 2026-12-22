import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { requireAuth } from '../../lib/auth';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { integer, object, oneOf, parseBody, parseQuery, search } from '../../lib/validation';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const query = parseQuery(context.request, object({
    mode: oneOf(['contacts', 'available'] as const).default('contacts'),
    search: search(),
  }));
  const db = getDatabase(context.env);
  const available = query.mode === 'available';
  const rows = await db.all<{ id: number; full_name: string; email: string; role: string }>(
    `SELECT u.id, u.full_name, u.email, u.role FROM users u
       WHERE u.is_active = 1 AND u.id <> ?
         AND ${available ? 'NOT EXISTS' : 'EXISTS'} (
           SELECT 1 FROM user_contacts c WHERE c.user_id = ? AND c.contact_id = u.id
         )
         AND instr(lower(u.email), lower(?)) > 0
       ORDER BY u.full_name COLLATE NOCASE, u.id`,
    [user.id, user.id, query.search ?? ''],
  );
  return context.ok(rows);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  const body = await parseBody(context.request, object({ contact_id: integer({ min: 1 }) }));
  if (body.contact_id === user.id) throw badRequest('No puedes añadirte a tus contactos.');
  const db = getDatabase(context.env);
  const contact = await db.first<{ id: number }>(
    'SELECT id FROM users WHERE id = ? AND is_active = 1', [body.contact_id],
  );
  if (!contact) throw notFound('El usuario no está disponible.');
  const result = await db.run(
    'INSERT OR IGNORE INTO user_contacts (user_id, contact_id) VALUES (?, ?)',
    [user.id, body.contact_id],
  );
  if (!result.meta.changes) throw conflict('Este usuario ya está en tus contactos.');
  return context.created({ contact_id: body.contact_id });
});

