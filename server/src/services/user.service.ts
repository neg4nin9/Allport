import bcrypt from 'bcryptjs';
import { db } from '../db/connection';
import { User, UserRole, UserSafe } from '../types/database';
import { CreateUserInput, UpdateUserInput, ChangePasswordInput } from '../schemas/user.schema';
import { createHttpError } from '../utils/authorization';

const USER_SAFE_SELECT = `
  SELECT
    u.id,
    u.email,
    u.full_name,
    u.role,
    u.tutor_id,
    t.full_name AS tutor_name,
    u.created_at
  FROM users u
  LEFT JOIN users t ON u.tutor_id = t.id
`;

export class UserService {
  /**
   * Validates tutor_id assignment rules for user creation and updates.
   */
  private static validateTutorAssignment(
    role: UserRole,
    tutorId: number | null,
    selfId?: number
  ): void {
    if (tutorId === null) {
      return;
    }

    if (role !== 'assistant') {
      throw createHttpError(
        'Solo los usuarios con rol assistant pueden tener un tutor asignado',
        400
      );
    }

    if (selfId !== undefined && tutorId === selfId) {
      throw createHttpError('Un usuario no puede ser su propio tutor', 400);
    }

    const tutor = db
      .prepare('SELECT id, role FROM users WHERE id = ?')
      .get(tutorId) as { id: number; role: UserRole } | undefined;

    if (!tutor || tutor.role !== 'therapist') {
      throw createHttpError(
        'El tutor especificado no existe o no tiene el rol therapist',
        400
      );
    }
  }

  /**
   * Returns all users ordered by creation date descending (without password_hash).
   */
  public static getAllUsers(): UserSafe[] {
    const stmt = db.prepare(`${USER_SAFE_SELECT} ORDER BY u.created_at DESC`);
    return stmt.all() as UserSafe[];
  }

  /**
   * Returns a single user by ID without password_hash, or null if not found.
   */
  public static getUserById(id: number): UserSafe | null {
    const stmt = db.prepare(`${USER_SAFE_SELECT} WHERE u.id = ?`);
    const user = stmt.get(id) as UserSafe | undefined;
    return user ?? null;
  }

  /**
   * Creates a new user. Throws 409 if email already exists, 400 if tutor assignment is invalid.
   */
  public static createUser(input: CreateUserInput): UserSafe {
    // Check email uniqueness
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(input.email);
    if (existing) {
      throw createHttpError('El correo electrónico ya está en uso', 409);
    }

    const tutorId = input.tutor_id ?? null;
    UserService.validateTutorAssignment(input.role, tutorId);

    const password_hash = bcrypt.hashSync(input.password, 10);

    const stmt = db.prepare(
      'INSERT INTO users (email, password_hash, full_name, role, tutor_id) VALUES (?, ?, ?, ?, ?)'
    );
    const result = stmt.run(input.email, password_hash, input.full_name, input.role, tutorId);

    return UserService.getUserById(result.lastInsertRowid as number) as UserSafe;
  }

  /**
   * Updates a user's fields. Only updates fields present in input.
   * Throws 409 if the new email is already in use by another user.
   * Throws 400 if tutor assignment is invalid.
   * Returns the updated user, or null if not found.
   */
  public static updateUser(id: number, input: UpdateUserInput): UserSafe | null {
    const existing = UserService.getUserById(id);
    if (!existing) return null;

    // Check email uniqueness against other users
    if (input.email !== undefined) {
      const emailOwner = db
        .prepare('SELECT id FROM users WHERE email = ? AND id != ?')
        .get(input.email, id);
      if (emailOwner) {
        throw createHttpError('El correo electrónico ya está en uso', 409);
      }
    }

    const effectiveRole: UserRole = input.role ?? existing.role;
    let tutorIdToUpdate: number | null | undefined;

    if (input.tutor_id !== undefined) {
      UserService.validateTutorAssignment(effectiveRole, input.tutor_id, id);
      tutorIdToUpdate = input.tutor_id;
    } else if (
      existing.role === 'assistant' &&
      input.role !== undefined &&
      input.role !== 'assistant'
    ) {
      // Clear tutor_id automatically when role changes from assistant to another role
      tutorIdToUpdate = null;
    }

    const fields: string[] = [];
    const values: unknown[] = [];

    if (input.email !== undefined) {
      fields.push('email = ?');
      values.push(input.email);
    }
    if (input.full_name !== undefined) {
      fields.push('full_name = ?');
      values.push(input.full_name);
    }
    if (input.role !== undefined) {
      fields.push('role = ?');
      values.push(input.role);
    }
    if (tutorIdToUpdate !== undefined) {
      fields.push('tutor_id = ?');
      values.push(tutorIdToUpdate);
    }

    if (fields.length > 0) {
      values.push(id);
      db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    }

    return UserService.getUserById(id);
  }

  /**
   * Changes a user's password.
   * Throws 400 if current_password doesn't match or passwords don't coincide.
   */
  public static changePassword(id: number, input: ChangePasswordInput): void {
    const stmt = db.prepare('SELECT id, password_hash FROM users WHERE id = ?');
    const user = stmt.get(id) as Pick<User, 'id' | 'password_hash'> | undefined;

    if (!user) {
      const error = new Error('Usuario no encontrado') as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }

    const isValid = bcrypt.compareSync(input.current_password, user.password_hash);
    if (!isValid) {
      const error = new Error('La contraseña actual no es correcta') as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const newHash = bcrypt.hashSync(input.new_password, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, id);
  }

  /**
   * Deletes a user. Prevents self-deletion.
   * Throws 400 if trying to delete own account, 404 if user not found.
   */
  public static deleteUser(id: number, requestingUserId: number): void {
    if (id === requestingUserId) {
      const error = new Error('No puedes eliminar tu propia cuenta') as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const existing = UserService.getUserById(id);
    if (!existing) {
      const error = new Error('Usuario no encontrado') as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  }
}
