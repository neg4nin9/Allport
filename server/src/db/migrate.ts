import { db } from './connection';
import { getSchemaSql } from './schema';
import Database from 'better-sqlite3';

export function runMigrations(database: Database.Database = db): void {
  console.log('[db:migrate] Starting database migration...');

  // Enable foreign keys
  database.pragma('foreign_keys = ON');

  // Create migrations tracking table
  database.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const initialMigrationName = '001_initial_schema';

  const checkStmt = database.prepare('SELECT id FROM _migrations WHERE name = ?');
  const alreadyApplied = checkStmt.get(initialMigrationName);

  if (alreadyApplied) {
    console.log(`[db:migrate] Migration '${initialMigrationName}' was already applied.`);
  } else {
    console.log(`[db:migrate] Applying migration '${initialMigrationName}'...`);
    const schemaSql = getSchemaSql();
    
    // Execute inside transaction for atomicity
    const apply = database.transaction(() => {
      database.exec(schemaSql);
      database.prepare('INSERT INTO _migrations (name) VALUES (?)').run(initialMigrationName);
    });

    apply();
    console.log(`[db:migrate] Migration '${initialMigrationName}' applied successfully.`);
  }

  const secondMigrationName = '002_patient_files_and_quick_notes';
  const secondApplied = checkStmt.get(secondMigrationName);

  if (secondApplied) {
    console.log(`[db:migrate] Migration '${secondMigrationName}' was already applied.`);
  } else {
    console.log(`[db:migrate] Applying migration '${secondMigrationName}'...`);
    const applySecond = database.transaction(() => {
      // Check patient_files columns
      const tableInfo = database.prepare("PRAGMA table_info('patient_files')").all() as Array<{ name: string }>;
      const colNames = tableInfo.map((col) => col.name);

      if (!colNames.includes('filename')) {
        database.exec('ALTER TABLE patient_files ADD COLUMN filename TEXT;');
      }
      if (!colNames.includes('original_name')) {
        database.exec('ALTER TABLE patient_files ADD COLUMN original_name TEXT;');
      }
      if (!colNames.includes('mime_type')) {
        database.exec('ALTER TABLE patient_files ADD COLUMN mime_type TEXT;');
      }
      if (!colNames.includes('size')) {
        database.exec('ALTER TABLE patient_files ADD COLUMN size INTEGER DEFAULT 0;');
      }
      if (!colNames.includes('path')) {
        database.exec('ALTER TABLE patient_files ADD COLUMN path TEXT;');
      }
      if (!colNames.includes('created_at')) {
        database.exec("ALTER TABLE patient_files ADD COLUMN created_at TEXT DEFAULT (datetime('now'));");
      }

      // Check quick_notes columns
      const qnInfo = database.prepare("PRAGMA table_info('quick_notes')").all() as Array<{ name: string }>;
      const qnCols = qnInfo.map((col) => col.name);
      if (!qnCols.includes('updated_at')) {
        database.exec("ALTER TABLE quick_notes ADD COLUMN updated_at TEXT DEFAULT (datetime('now'));");
      }

      database.prepare('INSERT INTO _migrations (name) VALUES (?)').run(secondMigrationName);
    });

    applySecond();
    console.log(`[db:migrate] Migration '${secondMigrationName}' applied successfully.`);
  }

  const thirdMigrationName = '003_tutor_and_patient_therapist';
  const thirdApplied = checkStmt.get(thirdMigrationName);

  if (thirdApplied) {
    console.log(`[db:migrate] Migration '${thirdMigrationName}' was already applied.`);
  } else {
    console.log(`[db:migrate] Applying migration '${thirdMigrationName}'...`);
    const applyThird = database.transaction(() => {
      const userCols = (
        database.prepare("PRAGMA table_info('users')").all() as Array<{ name: string }>
      ).map((col) => col.name);

      if (!userCols.includes('tutor_id')) {
        database.exec('ALTER TABLE users ADD COLUMN tutor_id INTEGER REFERENCES users(id) ON DELETE SET NULL;');
      }
      database.exec('CREATE INDEX IF NOT EXISTS idx_users_tutor_id ON users(tutor_id);');

      const patientCols = (
        database.prepare("PRAGMA table_info('patients')").all() as Array<{ name: string }>
      ).map((col) => col.name);

      if (!patientCols.includes('therapist_id')) {
        database.exec('ALTER TABLE patients ADD COLUMN therapist_id INTEGER REFERENCES users(id) ON DELETE SET NULL;');
      }
      database.exec('CREATE INDEX IF NOT EXISTS idx_patients_therapist_id ON patients(therapist_id);');

      database.prepare('INSERT INTO _migrations (name) VALUES (?)').run(thirdMigrationName);
    });

    applyThird();
    console.log(`[db:migrate] Migration '${thirdMigrationName}' applied successfully.`);
  }

  const fourthMigrationName = '004_patient_shares_and_transfers';
  const fourthApplied = checkStmt.get(fourthMigrationName);

  if (fourthApplied) {
    console.log(`[db:migrate] Migration '${fourthMigrationName}' was already applied.`);
  } else {
    console.log(`[db:migrate] Applying migration '${fourthMigrationName}'...`);
    const applyFourth = database.transaction(() => {
      database.exec(`
        CREATE TABLE IF NOT EXISTS patient_shares (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
          therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(patient_id, therapist_id)
        );

        CREATE INDEX IF NOT EXISTS idx_patient_shares_patient_id ON patient_shares(patient_id);
        CREATE INDEX IF NOT EXISTS idx_patient_shares_therapist_id ON patient_shares(therapist_id);

        CREATE TABLE IF NOT EXISTS patient_transfers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
          from_therapist_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          to_therapist_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          action TEXT NOT NULL CHECK(action IN ('transfer', 'share')),
          actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_patient_transfers_patient_id ON patient_transfers(patient_id);
        CREATE INDEX IF NOT EXISTS idx_patient_transfers_to_therapist_id ON patient_transfers(to_therapist_id);
        CREATE INDEX IF NOT EXISTS idx_patient_transfers_from_therapist_id ON patient_transfers(from_therapist_id);
      `);

      database.prepare('INSERT INTO _migrations (name) VALUES (?)').run(fourthMigrationName);
    });

    applyFourth();
    console.log(`[db:migrate] Migration '${fourthMigrationName}' applied successfully.`);
  }

  const fifthMigrationName = '005_notifications';
  const fifthApplied = checkStmt.get(fifthMigrationName);

  if (fifthApplied) {
    console.log(`[db:migrate] Migration '${fifthMigrationName}' was already applied.`);
  } else {
    console.log(`[db:migrate] Applying migration '${fifthMigrationName}'...`);
    const applyFifth = database.transaction(() => {
      database.exec(`
        CREATE TABLE IF NOT EXISTS notifications (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type TEXT NOT NULL DEFAULT 'reminder',
          sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          message TEXT,
          remind_at TEXT NOT NULL,
          lead_days INTEGER NOT NULL DEFAULT 3,
          is_read INTEGER NOT NULL DEFAULT 0,
          read_at TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE INDEX IF NOT EXISTS idx_notifications_recipient_id ON notifications(recipient_id);
        CREATE INDEX IF NOT EXISTS idx_notifications_sender_id ON notifications(sender_id);
        CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
        CREATE INDEX IF NOT EXISTS idx_notifications_remind_at ON notifications(remind_at);
        CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
      `);

      database.prepare('INSERT INTO _migrations (name) VALUES (?)').run(fifthMigrationName);
    });

    applyFifth();
    console.log(`[db:migrate] Migration '${fifthMigrationName}' applied successfully.`);
  }

  console.log('[db:migrate] All migrations executed successfully.');
}

// Allow direct CLI execution
if (require.main === module) {
  try {
    runMigrations();
    process.exit(0);
  } catch (error) {
    console.error('[db:migrate] Migration failed:', error);
    process.exit(1);
  }
}
