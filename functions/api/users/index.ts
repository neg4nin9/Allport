import { withApi } from '../../lib/http';
import { getDatabase } from '../../lib/db';
import { conflict, validationError, type ValidationIssue } from '../../lib/errors';
import { hashPassword, passwordPolicyIssues } from '../../lib/password';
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
  listUsers,
} from '../../lib/users';
import {
  integer,
  object,
  oneOf,
  paginationFields,
  parseBody,
  parseQuery,
  search,
  string,
} from '../../lib/validation';
import { recordActivityAudit, requestIpAddress, requestUserAgent } from '../../lib/activity-audit';

const createUserSchema = object({
  email: string({
    trim: true,
    lowercase: true,
    max: 254,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    patternMessage: 'El formato del correo electrónico no es válido.',
  }),
  password: string({ min: 8, max: 128 }),
  full_name: string({ trim: true, min: 2, max: 100 }),
  role: oneOf(USER_ROLES),
  tutor_id: integer({ min: 1 }).optional(),
});

export const onRequestGet: PagesFunction<Env> = withApi<Env>(async (context) => {
  const user = await requireAuth(context);
  requireAdmin(user);

  const query = parseQuery(context.request, object({
    search: search(),
    role: oneOf(USER_ROLES).optional(),
    ...paginationFields(200, 50),
  }));

  const db = getDatabase(context.env);
  const result = await listUsers(db, {
    search: query.search,
    role: query.role,
    limit: query.limit,
    offset: query.offset,
  });

  return context.paginated(result.data, result.total, query.limit, query.offset);
});

export const onRequestPost: PagesFunction<Env> = withApi<Env>(async (context) => {
  const actor = await requireAuth(context);
  requireAdmin(actor);

  const body = await parseBody(context.request, createUserSchema);
  const issues: ValidationIssue[] = [];

  for (const message of passwordPolicyIssues(body.password)) {
    issues.push({ path: 'password', message });
  }

  if (body.role !== 'assistant' && body.tutor_id !== undefined) {
    issues.push({ path: 'tutor_id', message: 'Solo los asistentes pueden tener tutor.' });
  }

  const db = getDatabase(context.env);

  if (body.role === 'assistant' && body.tutor_id !== undefined) {
    const tutor = await findActiveTherapist(db, body.tutor_id);
    if (!tutor) {
      issues.push({ path: 'tutor_id', message: 'El tutor debe ser un terapeuta activo.' });
    }
  }

  if (issues.length > 0) throw validationError(issues);

  if (await emailInUse(db, body.email)) {
    throw conflict('Ya existe un usuario con ese correo electrónico.');
  }

  const passwordHash = await hashPassword(body.password);

  // Aviso interno de bienvenida creado junto con la cuenta. `last_insert_rowid()`
  // resuelve el destinatario dentro de la misma transacción atómica.
  const welcomeTitle = '¡Bienvenido a Allport!';
  const welcomeMessage =
    'Tu cuenta está lista. Te recomendamos cambiar tu contraseña inicial desde ' +
    'Ajustes → Seguridad (/ajustes) para proteger tu acceso.';
  const welcomeAt = new Date().toISOString();

  try {
    const [insertResult] = await db.transaction([
      {
        sql: `INSERT INTO users (email, password_hash, full_name, role, tutor_id)
              VALUES (?, ?, ?, ?, ?)`,
        params: [body.email, passwordHash, body.full_name, body.role, body.tutor_id ?? null],
      },
      {
        sql: `INSERT INTO notifications
                (type, sender_id, recipient_id, title, message, remind_at)
              VALUES ('welcome', ?, last_insert_rowid(), ?, ?, ?)`,
        params: [actor.id, welcomeTitle, welcomeMessage, welcomeAt],
      },
    ]);

    const id = Number(insertResult.meta.last_row_id);
    const createdUser = await findUserById(db, id);
    if (!createdUser) throw new Error('El usuario recién creado no se pudo leer.');
    await recordActivityAudit(db, {
      actorId: actor.id,
      actorRole: actor.role,
      entityType: 'user',
      entityId: id,
      action: 'created',
      summary: 'Usuario creado',
      metadata: { role: body.role, tutor_id: body.tutor_id ?? null },
      ipAddress: requestIpAddress(context.request),
      userAgent: requestUserAgent(context.request),
    });

    return context.created(toPublicUser(createdUser));
  } catch (error) {
    if (isEmailUniqueViolation(error)) {
      throw conflict('Ya existe un usuario con ese correo electrónico.');
    }
    throw error;
  }
});
