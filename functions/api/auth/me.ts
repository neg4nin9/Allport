import { withApi } from '../../lib/http';
import { requireAuth, toPublicUser } from '../../lib/auth';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  return context.ok({ user: toPublicUser(user) });
});
