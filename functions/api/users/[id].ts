import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import {
  badRequest,
  conflict,
  notFound,
  validationError,
  type ValidationIssue,
} from '../../lib/errors';
import {
  USER_ROLES,
  requireAdmin,
  requireAuth,
  toPublicUser,
} from '../../lib/auth';
import {
  emailInUse,
  findActiveTherapist,
  findUserById,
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

const idSchema = object({ id: idParam() });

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
  requireAdmin(actor);

  const { id } = parseParams(context.params, idSchema);
  const body = await parseBody(context.request, updateUserSchema);
  const db = getDatabase(context.env);
  const existing = await findUserById(db, id);
  if (!existing) throw notFound('El usuario solicitado no existe.');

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

  return context.ok(toPublicUser(updated));
});

export const onRequestDelete: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  requireAdmin(actor);

  const { id } = parseParams(context.params, idSchema);
  if (id === actor.id) {
    throw badRequest('No puedes eliminar tu propia cuenta.');
  }

  const db = getDatabase(context.env);
  const target = await findUserById(db, id);
  if (!target) throw notFound('El usuario solicitado no existe.');

  if (target.role === 'admin') {
    const admins = await db.first<{ total: number }>(
      `SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1`,
    );
    if (Number(admins?.total ?? 0) <= 1) {
      throw badRequest('No se puede eliminar al último administrador.');
    }
  }

  const patients = await db.first<{ total: number }>(
    'SELECT COUNT(*) AS total FROM patients WHERE therapist_id = ?',
    [id],
  );
  if (Number(patients?.total ?? 0) > 0) {
    throw conflict('El usuario es responsable de pacientes. Transfiérelos antes de eliminarlo.');
  }

  await db.run('DELETE FROM users WHERE id = ?', [id]);

  return context.deleted(id, 'Usuario eliminado correctamente');
});
