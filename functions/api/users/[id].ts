import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  validationError,
  type ValidationIssue,
} from '../../lib/errors';
import {
  USER_ROLES,
  clearedSessionCookie,
  requireAdmin,
  requireAuth,
  revokeUserSessions,
  toPublicUser,
} from '../../lib/auth';
import { verifyPassword } from '../../lib/password';
import {
  emailInUse,
  findActiveTherapist,
  findUserById,
  findUserWithAuthById,
  isEmailUniqueViolation,
} from '../../lib/users';
import {
  idParam,
  integer,
  nullable,
  object,
  oneOf,
  parseBody,
  parseParams,
  string,
} from '../../lib/validation';
import {
  changedFieldNames,
  recordActivityAudit,
  requestIpAddress,
  requestUserAgent,
} from '../../lib/activity-audit';

const idSchema = object({ id: idParam() });

const deleteUserSchema = object({
  current_password: string({ min: 1, max: 128 }).optional(),
});

const updateUserSchema = object({
  email: string({
    trim: true,
    lowercase: true,
    max: 254,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    patternMessage: 'El formato del correo electrónico no es válido.',
  }).optional(),
  full_name: string({ trim: true, min: 2, max: 100 }).optional(),
  role: oneOf(USER_ROLES).optional(),
  tutor_id: nullable(integer({ min: 1 })).optional(),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  requireAdmin(actor);

  const { id } = parseParams(context.params, idSchema);
  const db = getDatabase(context.env);
  const user = await findUserById(db, id);
  if (!user) throw notFound('El usuario solicitado no existe.');

  return context.ok(toPublicUser(user));
});

export const onRequestPut: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);

  const { id } = parseParams(context.params, idSchema);
  const isSelf = actor.id === id;
  const isAdmin = actor.role === 'admin';
  if (!isAdmin && !isSelf) {
    throw forbidden('No tienes permiso para realizar esta operación.');
  }

  const body = await parseBody(context.request, updateUserSchema);
  if (!isAdmin && (body.role !== undefined || body.tutor_id !== undefined)) {
    throw forbidden('No tienes permiso para cambiar el rol o el tutor.');
  }

  const db = getDatabase(context.env);
  const existing = await findUserById(db, id);
  if (!existing) throw notFound('El usuario solicitado no existe.');

  const ownerAdminEmail = context.env.OWNER_ADMIN_EMAIL?.trim().toLowerCase();
  const isOwnerAdmin = ownerAdminEmail !== undefined &&
    existing.email.toLowerCase() === ownerAdminEmail;
  if (isOwnerAdmin && body.role !== undefined && body.role !== 'admin') {
    throw conflict('No se puede cambiar el rol de la cuenta de administración principal.');
  }

  if (Object.keys(body).length === 0) {
    throw badRequest('Debes enviar al menos un campo para actualizar.');
  }

  const issues: ValidationIssue[] = [];
  const nextRole = body.role ?? existing.role;
  let nextTutorId = body.tutor_id === undefined ? existing.tutor_id : body.tutor_id;

  if (nextRole !== 'assistant') {
    if (body.tutor_id !== undefined && body.tutor_id !== null) {
      issues.push({ path: 'tutor_id', message: 'Solo los asistentes pueden tener tutor.' });
    }
    nextTutorId = null;
  } else if (nextTutorId !== null) {
    if (nextTutorId === id) {
      issues.push({ path: 'tutor_id', message: 'Un usuario no puede ser su propio tutor.' });
    } else if (!(await findActiveTherapist(db, nextTutorId))) {
      issues.push({ path: 'tutor_id', message: 'El tutor debe ser un terapeuta activo.' });
    }
  }

  if (issues.length > 0) throw validationError(issues);

  if (body.email !== undefined && body.email !== existing.email) {
    if (await emailInUse(db, body.email, id)) {
      throw conflict('Ya existe un usuario con ese correo electrónico.');
    }
  }

  try {
    await db.run(
      `UPDATE users
       SET email = ?, full_name = ?, role = ?, tutor_id = ?
       WHERE id = ?`,
      [
        body.email ?? existing.email,
        body.full_name ?? existing.full_name,
        nextRole,
        nextTutorId,
        id,
      ],
    );
  } catch (error) {
    if (isEmailUniqueViolation(error)) {
      throw conflict('Ya existe un usuario con ese correo electrónico.');
    }
    throw error;
  }

  const updated = await findUserById(db, id);
  if (!updated) throw new Error('El usuario actualizado no se pudo leer.');
  const fields = changedFieldNames(
    existing as unknown as Record<string, unknown>,
    updated as unknown as Record<string, unknown>,
    ['email', 'full_name', 'role', 'tutor_id', 'is_active'],
  );
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'user',
    entityId: id,
    action: 'updated',
    summary: 'Usuario actualizado',
    metadata: { fields },
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });

  return context.ok(toPublicUser(updated));
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  const { id } = parseParams(context.params, idSchema);
  const isSelf = id === actor.id;

  // Un usuario puede eliminar su propia cuenta; el resto solo un admin.
  if (!isSelf) requireAdmin(actor);

  const db = getDatabase(context.env);
  const target = await findUserWithAuthById(db, id);
  if (!target) throw notFound('El usuario solicitado no existe.');

  const ownerAdminEmail = context.env.OWNER_ADMIN_EMAIL?.trim().toLowerCase();
  if (ownerAdminEmail && target.email.toLowerCase() === ownerAdminEmail) {
    throw conflict('No se puede eliminar la cuenta de administración principal desde la aplicación.');
  }

  if (isSelf) {
    const contentType = context.request.headers.get('Content-Type') ?? '';
    const hasJsonBody = /^application\/json(?:\s*;|$)/i.test(contentType);
    const currentPassword = hasJsonBody
      ? (await parseBody(context.request, deleteUserSchema, { required: false })).current_password
      : undefined;

    if (!currentPassword) {
      throw validationError([
        { path: 'current_password', message: 'Debes indicar tu contraseña actual.' },
      ]);
    }
    if (!(await verifyPassword(currentPassword, target.password_hash))) {
      throw validationError([
        { path: 'current_password', message: 'La contraseña actual no es correcta.' },
      ]);
    }
  }

  if (target.role === 'admin') {
    const admins = await db.first<{ total: number }>(
      `SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1`,
    );
    if (Number(admins?.total ?? 0) <= 1) {
      throw conflict(
        isSelf
          ? 'No puedes eliminar tu cuenta porque eres el único administrador activo. Designa otro administrador antes de continuar.'
          : 'No se puede eliminar al último administrador activo.',
      );
    }
  }

  const patients = await db.first<{ total: number }>(
    'SELECT COUNT(*) AS total FROM patients WHERE therapist_id = ?',
    [id],
  );
  if (Number(patients?.total ?? 0) > 0) {
    throw conflict(
      isSelf
        ? 'No puedes eliminar tu cuenta mientras seas responsable de pacientes. Transfiérelos antes de continuar.'
        : 'El usuario es responsable de pacientes. Transfiérelos antes de eliminarlo.',
    );
  }

  // Invalida todas las sesiones activas antes de eliminar la cuenta; el
  // borrado en cascada de `auth_sessions` lo garantiza igualmente.
  await revokeUserSessions(db, id);
  await recordActivityAudit(db, {
    actorId: actor.id,
    actorRole: actor.role,
    entityType: 'user',
    entityId: id,
    action: 'deleted',
    summary: 'Usuario eliminado',
    ipAddress: requestIpAddress(context.request),
    userAgent: requestUserAgent(context.request),
  });
  await db.run('DELETE FROM users WHERE id = ?', [id]);

  if (isSelf) {
    return context.json(
      { message: 'Tu cuenta se eliminó correctamente', id },
      { headers: { 'Set-Cookie': clearedSessionCookie(context.env) } },
    );
  }

  return context.deleted(id, 'Usuario eliminado correctamente');
});
