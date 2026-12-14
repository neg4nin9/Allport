import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import {
  authenticate,
  clearedSessionCookie,
  revokeSession,
} from '../../lib/auth';
import {
  recordActivityAudit,
  requestIpAddress,
  requestUserAgent,
} from '../../lib/activity-audit';

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async ({ request, env, json }) => {
  const user = await authenticate(request, env);
  if (user) {
    const db = getDatabase(env);
    await revokeSession(db, user.session_id);
    await recordActivityAudit(db, {
      actorId: user.id,
      actorRole: user.role,
      entityType: 'auth',
      entityId: user.id,
      action: 'logout',
      summary: 'Cierre de sesión',
      ipAddress: requestIpAddress(request),
      userAgent: requestUserAgent(request),
    });
  }

  return json(
    { message: 'Sesión cerrada correctamente' },
    { headers: { 'Set-Cookie': clearedSessionCookie(env) } },
  );
});
