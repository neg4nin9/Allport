import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import {
  authenticate,
  clearedSessionCookie,
  revokeSession,
} from '../../lib/auth';

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async ({ request, env, json }) => {
  const user = await authenticate(request, env);
  if (user) {
    await revokeSession(getDatabase(env), user.session_id);
  }

  return json(
    { message: 'Sesión cerrada correctamente' },
    { headers: { 'Set-Cookie': clearedSessionCookie(env) } },
  );
});
