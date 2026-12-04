import type { PagesFunction } from '@cloudflare/workers-types';

import { withApi } from '../lib/http';

export const onRequestGet: PagesFunction<Env> = withApi<Env>(({ env, json }) => {
  const bindings = {
    DB: Boolean(env.DB && typeof env.DB.prepare === 'function'),
    FILES: Boolean(env.FILES && typeof env.FILES.get === 'function'),
  };

  return json({
    status: 'ok',
    environment: env.APP_ENV,
    bindings,
  }, { status: bindings.DB && bindings.FILES ? 200 : 503 });
});
