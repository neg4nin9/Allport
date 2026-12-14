import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { unauthorized } from '../../lib/errors';
import { object, parseBody, string } from '../../lib/validation';
import {
  createSession,
  sessionCookie,
  toPublicUser,
} from '../../lib/auth';
import { DUMMY_PASSWORD_HASH, verifyPassword } from '../../lib/password';
import { findUserForLogin } from '../../lib/users';
import {
  checkLoginRateLimit,
  recordLoginFailure,
  clearLoginAttempts,
} from '../../lib/rate-limit';
import {
  recordActivityAudit,
  requestIpAddress,
  requestUserAgent,
} from '../../lib/activity-audit';

const loginSchema = object({
  email: string({ trim: true, lowercase: true, max: 254, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, patternMessage: 'El formato del correo electrónico no es válido.' }),
  password: string({ min: 1, max: 128 }),
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async ({ request, env, json }) => {
  const body = await parseBody(request, loginSchema);

  // Comprobar límite antes de consultar la base de datos.
  checkLoginRateLimit(request, body.email);

  const db = getDatabase(env);
  const user = await findUserForLogin(db, body.email);

  // Mismo coste de derivación y mensaje tanto si el correo no existe como si
  // la contraseña es incorrecta o la cuenta está inactiva.
  const storedHash = user?.password_hash ?? DUMMY_PASSWORD_HASH;
  const passwordMatches = await verifyPassword(body.password, storedHash);
  if (!user || user.is_active !== 1 || !passwordMatches) {
    recordLoginFailure(request, body.email);
    await recordActivityAudit(db, {
      actorId: user?.id ?? null,
      actorRole: user?.role ?? null,
      entityType: 'auth',
      action: 'login_failed',
      summary: 'Intento de inicio de sesión fallido',
      metadata: { email_attempt: body.email },
      ipAddress: requestIpAddress(request),
      userAgent: requestUserAgent(request),
    });
    throw unauthorized('Correo o contraseña incorrectos.');
  }

  clearLoginAttempts(request, body.email);
  const { token } = await createSession(db, user.id, env);
  await recordActivityAudit(db, {
    actorId: user.id,
    actorRole: user.role,
    entityType: 'auth',
    entityId: user.id,
    action: 'login_success',
    summary: 'Inicio de sesión correcto',
    ipAddress: requestIpAddress(request),
    userAgent: requestUserAgent(request),
  });

  return json(
    { message: 'Sesión iniciada correctamente', user: toPublicUser(user) },
    { headers: { 'Set-Cookie': sessionCookie(token, env) } },
  );
});
