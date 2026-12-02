import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import Database from 'better-sqlite3';
import { db } from './connection';

dotenv.config();

export function runSeed(database: Database.Database = db): void {
  console.log('[db:seed] Starting database seed...');

  const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@allport.com').trim().toLowerCase();
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin123!*';
  const adminName = process.env.DEFAULT_ADMIN_NAME || 'Dra. Elena Rostova';
  const adminRole = 'admin';

  // Check if admin user already exists (idempotency check)
  const existingUser = database
    .prepare('SELECT id, email, full_name, role FROM users WHERE email = ?')
    .get(adminEmail) as { id: number; email: string; full_name: string; role: string } | undefined;

  if (existingUser) {
    console.log(`[db:seed] User '${adminEmail}' already exists (ID: ${existingUser.id}, Role: ${existingUser.role}). Skipping insertion.`);
    return;
  }

  console.log(`[db:seed] Creating initial admin/therapist user: ${adminEmail}...`);
  const saltRounds = 10;
  const passwordHash = bcrypt.hashSync(adminPassword, saltRounds);

  const insertStmt = database.prepare(`
    INSERT INTO users (email, password_hash, full_name, role)
    VALUES (?, ?, ?, ?)
  `);

  const result = insertStmt.run(adminEmail, passwordHash, adminName, adminRole);
  console.log(`[db:seed] Default admin user created successfully with ID: ${result.lastInsertRowid}`);
  console.log('[db:seed] Seed completed successfully.');
}

// Allow direct CLI execution
if (require.main === module) {
  try {
    runSeed();
    process.exit(0);
  } catch (error) {
    console.error('[db:seed] Seed failed:', error);
    process.exit(1);
  }
}
