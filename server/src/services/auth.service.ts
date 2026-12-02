import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/connection';
import { User, UserSafe } from '../types/database';
import { JwtUserPayload } from '../types/auth';
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config/auth';

export class AuthService {
  /**
   * Validates user credentials against the database.
   * Returns sanitized UserSafe object if valid, null otherwise.
   */
  public static validateCredentials(email: string, password: string): UserSafe | null {
    const normalizedEmail = email.trim().toLowerCase();
    const stmt = db.prepare(`
      SELECT
        u.id,
        u.email,
        u.password_hash,
        u.full_name,
        u.role,
        u.tutor_id,
        t.full_name AS tutor_name,
        u.created_at
      FROM users u
      LEFT JOIN users t ON u.tutor_id = t.id
      WHERE u.email = ?
    `);
    const user = stmt.get(normalizedEmail) as (User & { tutor_name: string | null }) | undefined;

    if (!user) {
      return null;
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password_hash);
    if (!isPasswordValid) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      tutor_id: user.tutor_id ?? null,
      tutor_name: user.tutor_name ?? null,
      created_at: user.created_at,
    };
  }

  /**
   * Generates a signed JWT token containing user identity and role.
   */
  public static generateToken(payload: JwtUserPayload): string {
    const signOptions: jwt.SignOptions = {
      expiresIn: (JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']) || '24h',
    };
    return jwt.sign(payload, JWT_SECRET, signOptions);
  }

  /**
   * Verifies and decodes a JWT token. Throws if invalid or expired.
   */
  public static verifyToken(token: string): JwtUserPayload {
    return jwt.verify(token, JWT_SECRET) as JwtUserPayload;
  }

  /**
   * Retrieves user by ID without sensitive password hash.
   */
  public static getUserById(id: number): UserSafe | null {
    const stmt = db.prepare(`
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
      WHERE u.id = ?
    `);
    const user = stmt.get(id) as UserSafe | undefined;
    return user || null;
  }
}
