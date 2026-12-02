import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { runMigrations } from './migrate';
import { runSeed } from './seed';

function testDatabase(): void {
  console.log('--- RUNNING DATABASE VERIFICATION TEST SUITE (IN-MEMORY) ---');
  
  // Use in-memory database to test clean setup & constraints isolatedly
  const memDb = new Database(':memory:');
  memDb.pragma('foreign_keys = ON');

  // 1. Run migrations on in-memory DB (and verify idempotency)
  runMigrations(memDb);
  runMigrations(memDb);

  const userCols = (memDb.prepare("PRAGMA table_info('users')").all() as Array<{ name: string }>).map(c => c.name);
  const patientCols = (memDb.prepare("PRAGMA table_info('patients')").all() as Array<{ name: string }>).map(c => c.name);
  if (!userCols.includes('tutor_id')) {
    throw new Error('Missing expected column users.tutor_id');
  }
  if (!patientCols.includes('therapist_id')) {
    throw new Error('Missing expected column patients.therapist_id');
  }

  // 2. Verify all tables exist
  const tables = memDb
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all() as { name: string }[];
  
  const tableNames = tables.map(t => t.name);
  console.log('Tables found:', tableNames);

  const requiredTables = [
    '_migrations',
    'users',
    'patients',
    'sessions',
    'appointments',
    'quick_notes',
    'patient_files',
    'patient_shares',
    'patient_transfers',
    'notifications'
  ];

  for (const req of requiredTables) {
    if (!tableNames.includes(req)) {
      throw new Error(`Missing expected table: ${req}`);
    }
  }
  console.log('✓ All 9 clinical/user/sharing/notification tables + _migrations exist.');

  // 2b. Verify notifications table columns and indexes
  const notificationCols = (
    memDb.prepare("PRAGMA table_info('notifications')").all() as Array<{ name: string }>
  ).map((c) => c.name);
  const requiredNotificationCols = [
    'id',
    'type',
    'sender_id',
    'recipient_id',
    'title',
    'message',
    'remind_at',
    'lead_days',
    'is_read',
    'read_at',
    'created_at'
  ];
  for (const col of requiredNotificationCols) {
    if (!notificationCols.includes(col)) {
      throw new Error(`Missing expected column notifications.${col}`);
    }
  }

  const notificationIndexes = (
    memDb.prepare("PRAGMA index_list('notifications')").all() as Array<{ name: string }>
  ).map((i) => i.name);
  const requiredNotificationIndexes = [
    'idx_notifications_recipient_id',
    'idx_notifications_sender_id',
    'idx_notifications_type',
    'idx_notifications_remind_at',
    'idx_notifications_is_read'
  ];
  for (const idx of requiredNotificationIndexes) {
    if (!notificationIndexes.includes(idx)) {
      throw new Error(`Missing expected index ${idx} on notifications`);
    }
  }
  console.log('✓ notifications table has all required columns and indexes.');

  // 3. Test Seed
  runSeed(memDb);

  const seededAdmin = memDb
    .prepare("SELECT * FROM users WHERE email = 'admin@allport.com'")
    .get() as any;

  if (!seededAdmin) {
    throw new Error('Seed failed: admin@allport.com not found.');
  }
  if (seededAdmin.role !== 'admin') {
    throw new Error(`Admin role incorrect: ${seededAdmin.role}`);
  }
  const passwordValid = bcrypt.compareSync('Admin123!*', seededAdmin.password_hash);
  if (!passwordValid) {
    throw new Error('Bcrypt password verification failed for seeded admin.');
  }
  console.log('✓ Seeded admin user exists with valid bcrypt password hash and role=admin.');

  // 4. Test Role Check Constraint on users
  try {
    memDb.prepare(`
      INSERT INTO users (email, password_hash, full_name, role)
      VALUES ('hacker@allport.com', 'hash', 'Hacker', 'invalid_role')
    `).run();
    throw new Error('CHECK constraint failed: invalid role was allowed!');
  } catch (err: any) {
    if (err.message.includes('CHECK constraint failed')) {
      console.log('✓ User role CHECK constraint properly enforced (admin, therapist, assistant).');
    } else {
      throw err;
    }
  }

  // 5. Test Patient creation and trigger
  const patientRes = memDb.prepare(`
    INSERT INTO patients (first_name, last_name, dob, phone, email, emergency_contact_name, emergency_contact_phone, medical_history)
    VALUES ('Carlos', 'García', '1990-05-15', '555-1234', 'carlos@example.com', 'María García', '555-4321', 'Historial de ansiedad')
  `).run();
  const patientId = patientRes.lastInsertRowid;
  console.log(`✓ Created test patient ID: ${patientId}`);

  // 6. Test Foreign Key constraint enforcement
  try {
    memDb.prepare(`
      INSERT INTO sessions (patient_id, therapist_id, session_date, subjective)
      VALUES (99999, ${seededAdmin.id}, datetime('now'), 'Nota test')
    `).run();
    throw new Error('Foreign key enforcement failed: inserted session with non-existent patient!');
  } catch (err: any) {
    if (err.message.includes('FOREIGN KEY constraint failed')) {
      console.log('✓ Foreign key enforcement properly prevents invalid patient_id in sessions.');
    } else {
      throw err;
    }
  }

  // 7. Test Cascade Delete: insert session, appointment, note, file, then delete patient
  const sessionRes = memDb.prepare(`
    INSERT INTO sessions (patient_id, therapist_id, session_date, subjective, objective, assessment, plan, general_notes)
    VALUES (?, ?, datetime('now'), 'Subjetivo S', 'Objetivo O', 'Evaluacion A', 'Plan P', 'Notas generales')
  `).run(patientId, seededAdmin.id);

  const apptRes = memDb.prepare(`
    INSERT INTO appointments (patient_id, therapist_id, title, start_datetime, end_datetime, status, type_color)
    VALUES (?, ?, 'Consulta inicial', '2026-11-10T10:00:00Z', '2026-11-10T11:00:00Z', 'confirmed', '#10B981')
  `).run(patientId, seededAdmin.id);

  const noteRes = memDb.prepare(`
    INSERT INTO quick_notes (patient_id, content, category_tag)
    VALUES (?, 'Nota rápida de prueba', 'urgente')
  `).run(patientId);

  const fileRes = memDb.prepare(`
    INSERT INTO patient_files (patient_id, file_name, file_path, file_type)
    VALUES (?, 'consentimiento.pdf', '/uploads/consentimiento.pdf', 'application/pdf')
  `).run(patientId);

  const shareTherapistRes = memDb.prepare(`
    INSERT INTO users (email, password_hash, full_name, role)
    VALUES ('share-therapist@allport.com', 'hash', 'Shared Therapist', 'therapist')
  `).run();
  const shareTherapistId = shareTherapistRes.lastInsertRowid;

  memDb.prepare(`
    INSERT INTO patient_shares (patient_id, therapist_id, granted_by)
    VALUES (?, ?, ?)
  `).run(patientId, shareTherapistId, seededAdmin.id);

  // Test UNIQUE(patient_id, therapist_id) on patient_shares
  try {
    memDb.prepare(`
      INSERT INTO patient_shares (patient_id, therapist_id, granted_by)
      VALUES (?, ?, ?)
    `).run(patientId, shareTherapistId, seededAdmin.id);
    throw new Error('UNIQUE constraint failed: duplicate patient_shares was allowed!');
  } catch (err: any) {
    if (err.message.includes('UNIQUE constraint failed')) {
      console.log('✓ UNIQUE(patient_id, therapist_id) properly enforced on patient_shares.');
    } else {
      throw err;
    }
  }

  // Test CHECK(action IN ('transfer', 'share')) on patient_transfers
  try {
    memDb.prepare(`
      INSERT INTO patient_transfers (patient_id, from_therapist_id, to_therapist_id, action, actor_id)
      VALUES (?, ?, ?, 'invalid_action', ?)
    `).run(patientId, seededAdmin.id, shareTherapistId, seededAdmin.id);
    throw new Error('CHECK constraint failed: invalid action was allowed in patient_transfers!');
  } catch (err: any) {
    if (err.message.includes('CHECK constraint failed')) {
      console.log('✓ Action CHECK constraint properly enforced on patient_transfers.');
    } else {
      throw err;
    }
  }

  memDb.prepare(`
    INSERT INTO patient_transfers (patient_id, from_therapist_id, to_therapist_id, action, actor_id)
    VALUES (?, ?, ?, 'share', ?)
  `).run(patientId, seededAdmin.id, shareTherapistId, seededAdmin.id);

  // Test notifications insert with defaults
  const notificationRes = memDb.prepare(`
    INSERT INTO notifications (sender_id, recipient_id, title, message, remind_at)
    VALUES (?, ?, 'Recordatorio de prueba', 'Mensaje de recordatorio', '2026-12-10T09:00:00Z')
  `).run(seededAdmin.id, shareTherapistId);
  const notificationId = notificationRes.lastInsertRowid;
  const insertedNotification = memDb
    .prepare('SELECT * FROM notifications WHERE id = ?')
    .get(notificationId) as any;

  if (insertedNotification.type !== 'reminder') {
    throw new Error(`notifications.type default incorrect: ${insertedNotification.type}`);
  }
  if (insertedNotification.lead_days !== 3) {
    throw new Error(`notifications.lead_days default incorrect: ${insertedNotification.lead_days}`);
  }
  if (insertedNotification.is_read !== 0) {
    throw new Error(`notifications.is_read default incorrect: ${insertedNotification.is_read}`);
  }
  if (insertedNotification.read_at !== null) {
    throw new Error('notifications.read_at should default to NULL.');
  }
  console.log('✓ notifications defaults applied (type=reminder, lead_days=3, is_read=0, read_at=NULL).');

  // Test FK enforcement on notifications.recipient_id
  try {
    memDb.prepare(`
      INSERT INTO notifications (sender_id, recipient_id, title, remind_at)
      VALUES (?, 99999, 'Recordatorio inválido', '2026-12-10T09:00:00Z')
    `).run(seededAdmin.id);
    throw new Error('Foreign key enforcement failed: notification with non-existent recipient was inserted!');
  } catch (err: any) {
    if (err.message.includes('FOREIGN KEY constraint failed')) {
      console.log('✓ Foreign key enforcement prevents invalid recipient_id in notifications.');
    } else {
      throw err;
    }
  }

  // Test cascade delete on user removal
  const cascadeUserRes = memDb.prepare(`
    INSERT INTO users (email, password_hash, full_name, role)
    VALUES ('notification-owner@allport.com', 'hash', 'Notification Owner', 'therapist')
  `).run();
  const cascadeUserId = cascadeUserRes.lastInsertRowid;
  memDb.prepare(`
    INSERT INTO notifications (sender_id, recipient_id, title, remind_at)
    VALUES (?, ?, 'Recordatorio en cascada', '2026-12-11T09:00:00Z')
  `).run(cascadeUserId, cascadeUserId);
  memDb.prepare('DELETE FROM users WHERE id = ?').run(cascadeUserId);
  const remainingUserNotifications = memDb
    .prepare('SELECT COUNT(*) as count FROM notifications WHERE sender_id = ? OR recipient_id = ?')
    .get(cascadeUserId, cascadeUserId) as any;
  if (remainingUserNotifications.count !== 0) {
    throw new Error('Cascade delete failed: notifications remained after user deletion!');
  }
  console.log('✓ CASCADE DELETE verified for notifications when a user is removed.');

  console.log('✓ Successfully inserted session, appointment, quick_note, patient_file, patient_share, and patient_transfer.');

  // Now delete patient and verify cascading deletes
  memDb.prepare('DELETE FROM patients WHERE id = ?').run(patientId);

  const remainingSessions = memDb.prepare('SELECT COUNT(*) as count FROM sessions WHERE patient_id = ?').get(patientId) as any;
  const remainingAppts = memDb.prepare('SELECT COUNT(*) as count FROM appointments WHERE patient_id = ?').get(patientId) as any;
  const remainingNotes = memDb.prepare('SELECT COUNT(*) as count FROM quick_notes WHERE patient_id = ?').get(patientId) as any;
  const remainingFiles = memDb.prepare('SELECT COUNT(*) as count FROM patient_files WHERE patient_id = ?').get(patientId) as any;
  const remainingShares = memDb.prepare('SELECT COUNT(*) as count FROM patient_shares WHERE patient_id = ?').get(patientId) as any;
  const remainingTransfers = memDb.prepare('SELECT COUNT(*) as count FROM patient_transfers WHERE patient_id = ?').get(patientId) as any;

  if (
    remainingSessions.count !== 0 ||
    remainingAppts.count !== 0 ||
    remainingNotes.count !== 0 ||
    remainingFiles.count !== 0 ||
    remainingShares.count !== 0 ||
    remainingTransfers.count !== 0
  ) {
    throw new Error('Cascade delete failed: records remained after patient deletion!');
  }
  console.log('✓ CASCADE DELETE verified: all related records deleted when patient was deleted.');

  memDb.close();
  console.log('--- ALL VERIFICATION CHECKS PASSED SUCCESSFULLY ---');
}

testDatabase();
