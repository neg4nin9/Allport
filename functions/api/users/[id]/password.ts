import { withApi } from '../../../lib/http';
import { getDatabase } from '../../../lib/db';
import { badRequest, notFound, validationError, type ValidationIssue } from '../../../lib/errors';
import {
  requireAdmin,
  requireAuth,
  revokeUserSessions,
} from '../../../lib/auth';
import { hashPassword, passwordPolicyIssues, verifyPassword } from '../../../lib/password';
import { findUserWithAuthById } from '../../../lib/users';
import {
  idParam,
  object,
  parseBody,
  parseParams,
  string,
} from '../../../lib/validation';

const idSchema = object({ id: idParam() });

const passwordSchema = object({
  current_password: string({ min: 1, max: 128 }).optional(),
  new_password: string({ min: 8, max: 128 }),
  confirm_password: string({ min: 1, max: 128 }),
});

export const onRequestPut: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const isSelf = actor.id === id;

  if (!isSelf) requireAdmin(actor);

  const body = await parseBody(context.request, passwordSchema);
  const db = getDatabase(context.env);
  const target = await findUserWithAuthById(db, id);
  if (!target) throw notFound('El usuario solicitado no existe.');

  const issues: ValidationIssue[] = [];

  for (const message of passwordPolicyIssues(body.new_password)) {
    issues.push({ path: 'new_password', message });
  }

  if (body.new_password !== body.confirm_password) {
    issues.push({ path: 'confirm_password', message: 'Las contraseñas no coinciden.' });
  }

  if (isSelf) {
    if (body.current_password === undefined) {
      issues.push({ path: 'current_password', message: 'Debes indicar tu contraseña actual.' });
    } else if (!(await verifyPassword(body.current_password, target.password_hash))) {
      issues.push({ path: 'current_password', message: 'La contraseña actual no es correcta.' });
    }
  }

  if (issues.length > 0) throw validationError(issues);

  if (await verifyPassword(body.new_password, target.password_hash)) {
    throw badRequest('La nueva contraseña debe ser distinta de la actual.');
  }

  const passwordHash = await hashPassword(body.new_password);
  await db.run(
    'UPDATE users SET password_hash = ? WHERE id = ?',
    [passwordHash, id],
  );

  // El cambio invalida las demás sesiones. Si el propio usuario cambia su
  // contraseña, conserva la sesión desde la que lo hace.
  await revokeUserSessions(db, id, isSelf ? actor.session_id : undefined);

  return context.ok({ message: 'Contraseña actualizada correctamente' });
});
