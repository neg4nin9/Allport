#!/usr/bin/env node
/**
 * Datos de desarrollo sintéticos para Allport.
 *
 * - Solo se ejecuta contra D1 local: nunca contra staging ni producción.
 * - Reconstruye los datos de los módulos desde cero (borra y vuelve a insertar).
 * - Genera contraseñas aleatorias para cada usuario y las muestra una sola vez
 *   por terminal. No hay credenciales ni hashes reutilizables en el repositorio.
 *
 * Uso:
 *   npm run db:seed:local
 *
 * Opciones internas para pruebas de integración:
 *   --persist-to <dir>              Usa un estado local aislado (no `.wrangler/state`).
 *   ALLPORT_SEED_PASSWORD=<valor>   Contraseña fija efímera para todos los usuarios.
 */

import { randomBytes } from 'node:crypto';
import { unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hashPassword } from './lib/password.mjs';
import { applyMigrations, executeD1File, queryD1 } from './lib/wrangler.mjs';

const argv = process.argv.slice(2);
if (argv.includes('--remote') || argv.includes('--env')) {
  console.error('El seed sintético solo puede ejecutarse en D1 local.');
  process.exit(1);
}

const persistToIndex = argv.indexOf('--persist-to');
const persistTo = persistToIndex >= 0 ? argv[persistToIndex + 1] : undefined;
const fixedPassword = process.env.ALLPORT_SEED_PASSWORD;

const database = 'allport-db';
const local = true;

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function iso(...modifiers) {
  const args = modifiers.map((modifier) => `'${modifier}'`).join(', ');
  return `strftime('%Y-%m-%dT%H:%M:%fZ', 'now', ${args})`;
}

function devPassword() {
  // Mayúscula y dígito garantizados para cumplir la política de desarrollo.
  if (fixedPassword) return fixedPassword;
  return `Dev-${randomBytes(9).toString('base64url')}-7`;
}

const users = [
  { id: 1, email: 'admin@allport.test', name: 'Ana Administradora', role: 'admin', tutor: 'NULL' },
  { id: 2, email: 'laura@allport.test', name: 'Laura Méndez', role: 'therapist', tutor: 'NULL' },
  { id: 3, email: 'carlos@allport.test', name: 'Carlos Vega', role: 'therapist', tutor: 'NULL' },
  { id: 4, email: 'marta@allport.test', name: 'Marta Solís', role: 'therapist', tutor: 'NULL' },
  { id: 5, email: 'andrea@allport.test', name: 'Andrea Asistente', role: 'assistant', tutor: '2' },
  { id: 6, email: 'bruno@allport.test', name: 'Bruno Sin Tutor', role: 'assistant', tutor: 'NULL' },
];

const passwords = new Map();
for (const user of users) {
  const password = devPassword();
  passwords.set(user.id, password);
  user.passwordHash = hashPassword(password);
}

const statements = [];

// Borrado en orden hijo -> padre para respetar las claves foráneas.
statements.push('PRAGMA foreign_keys = ON;');
for (const table of [
  'file_cleanup_queue',
  'notifications',
  'patient_files',
  'quick_notes',
  'appointments',
  'sessions',
  'patient_transfers',
  'patient_shares',
  'patients',
  'users',
]) {
  statements.push(`DELETE FROM ${table};`);
}
statements.push(
  "DELETE FROM sqlite_sequence WHERE name IN ('users','patients','patient_shares','patient_transfers','sessions','appointments','quick_notes','patient_files','file_cleanup_queue','notifications');",
);

for (const user of users) {
  statements.push(
    `INSERT INTO users (id, email, password_hash, full_name, role, tutor_id, is_active, created_at, updated_at) VALUES (` +
      `${user.id}, ${sqlString(user.email)}, ${sqlString(user.passwordHash)}, ${sqlString(user.name)}, ` +
      `${sqlString(user.role)}, ${user.tutor}, 1, ${iso('-45 days')}, ${iso('-45 days')});`,
  );
}

statements.push(`
INSERT INTO patients
  (id, therapist_id, first_name, last_name, dob, phone, email,
   emergency_contact_name, emergency_contact_phone, medical_history, created_at, updated_at)
VALUES
  (1, 2, 'Ana', 'Ruiz', '1990-05-14', '+52 55 1234 5678', 'ana.ruiz@example.test',
   'Luis Ruiz', '+52 55 8765 4321', 'Sin antecedentes relevantes.', ${iso('-20 days')}, ${iso('-2 days')}),
  (2, 2, 'Mateo', 'Díaz', '1985-11-02', '+52 55 2222 3333', 'mateo.diaz@example.test',
   'Rosa Díaz', '+52 55 4444 5555', 'Alergia a la penicilina.', ${iso('-3 days')}, ${iso('-3 days')}),
  (3, 3, 'Sofía', 'León', '1998-02-21', '+52 55 6666 7777', 'sofia.leon@example.test',
   'Marco León', '+52 55 8888 9999', 'Refiere ansiedad situacional.', ${iso('-1 day')}, ${iso('-1 day')}),
  (4, 3, 'Jorge', 'Ramos', '1979-08-30', '+52 55 1010 2020', 'jorge.ramos@example.test',
   'Elena Ramos', '+52 55 3030 4040', 'Seguimiento de duelo.', ${iso('-30 days')}, ${iso('-25 days')}),
  (5, 2, 'Elena', 'Paz', '1994-12-09', '+52 55 5050 6060', 'elena.paz@example.test',
   'Iván Paz', '+52 55 7070 8080', 'Paciente transferida desde otro terapeuta.', ${iso('-10 days')}, ${iso('-10 days')}),
  (6, 4, 'Lucía', 'Ortega', '2001-03-17', '+52 55 9090 1111', 'lucia.ortega@example.test',
   'Sara Ortega', '+52 55 1212 1313', 'Primera entrevista completada.', ${iso('-2 days')}, ${iso('-2 days')});
`);

statements.push(`
INSERT INTO patient_shares (id, patient_id, therapist_id, granted_by, created_at) VALUES
  (1, 4, 2, 3, ${iso('-25 days')}),
  (2, 1, 4, 2, ${iso('-15 days')});
`);

statements.push(`
INSERT INTO patient_transfers
  (id, patient_id, from_therapist_id, to_therapist_id, action, actor_id, created_at)
VALUES
  (1, 4, 3, 2, 'share', 3, ${iso('-25 days')}),
  (2, 5, 3, 2, 'transfer', 3, ${iso('-10 days')}),
  (3, 1, 2, 4, 'share', 2, ${iso('-15 days')});
`);

statements.push(`
INSERT INTO sessions
  (id, patient_id, therapist_id, session_date, subjective, objective, assessment, plan,
   general_notes, created_at, updated_at)
VALUES
  (1, 1, 2, ${iso('-7 days')}, 'Refiere mejoría del sueño.', 'Afecto eutímico; discurso coherente.',
   'Progreso parcial.', 'Continuar seguimiento semanal.', NULL, ${iso('-7 days')}, ${iso('-7 days')}),
  (2, 1, 2, ${iso('-1 day')}, 'Dificultad para conciliar el sueño dos noches.', 'Sin signos de alarma.',
   'Insomnio leve.', 'Higiene del sueño y revisión en una semana.', 'Paciente colaboradora.',
   ${iso('-1 day')}, ${iso('-1 day')}),
  (3, 2, 2, ${iso('-3 days')}, 'Ansiedad antes del trabajo.', 'Respiración agitada al inicio, luego estable.',
   'Ansiedad situacional.', 'Ejercicios de respiración diarios.', NULL, ${iso('-3 days')}, ${iso('-3 days')}),
  (4, 3, 3, ${iso('-2 days')}, 'Preocupación constante por el futuro.', 'Afecto ansioso.',
   'Evaluar seguimiento.', 'Psicoeducación y registro de pensamientos.', NULL, ${iso('-2 days')}, ${iso('-2 days')}),
  (5, 4, 2, ${iso('-5 days')}, 'Habla de la pérdida con menor angustia.', 'Afecto estable.',
   'Duelo en evolución.', 'Mantener espacio de escucha.', 'Sesión compartida con autorización del responsable.',
   ${iso('-5 days')}, ${iso('-5 days')}),
  (6, 5, 2, ${iso('-4 days')}, 'Primera sesión tras la transferencia.', 'Afecto eutímico.',
   'Sin datos suficientes.', 'Continuar evaluación.', NULL, ${iso('-4 days')}, ${iso('-4 days')}),
  (7, 6, 4, ${iso('-6 days')}, 'Entrevista inicial.', 'Discurso organizado.', 'Impresión inicial.',
   'Agendar seguimiento.', NULL, ${iso('-6 days')}, ${iso('-6 days')});
`);

statements.push(`
INSERT INTO appointments
  (id, patient_id, therapist_id, title, start_datetime, end_datetime, status, type_color, notes,
   created_at, updated_at)
VALUES
  (1, 1, 2, 'Sesión de seguimiento', ${iso('+2 hours')}, ${iso('+3 hours')}, 'confirmed', '#3B82F6',
   'Traer registro de sueño.', ${iso('-2 days')}, ${iso('-2 days')}),
  (2, 2, 2, 'Sesión de control', ${iso('+4 hours')}, ${iso('+5 hours')}, 'pending', '#8B5CF6',
   NULL, ${iso('-1 day')}, ${iso('-1 day')}),
  (3, 3, 3, 'Evaluación inicial', ${iso('-1 hour')}, ${iso('+30 minutes')}, 'completed', '#10B981',
   'Sesión completada en tiempo.', ${iso('-3 days')}, ${iso('-1 hour')}),
  (4, 4, 2, 'Sesión compartida', ${iso('+1 day')}, ${iso('+1 day', '+1 hour')}, 'confirmed', '#F59E0B',
   'Paciente compartido por Carlos.', ${iso('-1 day')}, ${iso('-1 day')}),
  (5, 1, 2, 'Sesión cancelada', ${iso('-3 days')}, ${iso('-3 days', '+1 hour')}, 'cancelled', '#EF4444',
   'Cancelada por la paciente.', ${iso('-5 days')}, ${iso('-3 days')}),
  (6, 5, 2, 'Seguimiento post-transferencia', ${iso('-2 days')}, ${iso('-2 days', '+1 hour')}, 'no_show', '#64748B',
   'No se presentó.', ${iso('-4 days')}, ${iso('-2 days')}),
  (7, 6, 4, 'Primera sesión', ${iso('+6 hours')}, ${iso('+7 hours')}, 'pending', '#3B82F6',
   NULL, ${iso('-2 days')}, ${iso('-2 days')});
`);

statements.push(`
INSERT INTO quick_notes (id, patient_id, created_by_id, content, category_tag, created_at, updated_at) VALUES
  (1, 1, 2, 'Prefiere sesiones por la tarde.', 'preferencias', ${iso('-6 days')}, ${iso('-6 days')}),
  (2, 2, 2, 'Revisar tarea de respiración en la próxima sesión.', 'seguimiento', ${iso('-3 days')}, ${iso('-3 days')}),
  (3, 3, 3, 'Contactar preferentemente en horario laboral.', 'general', ${iso('-2 days')}, ${iso('-2 days')}),
  (4, 4, 3, 'Compartido con Laura para continuidad del duelo.', 'seguimiento', ${iso('-25 days')}, ${iso('-25 days')}),
  (5, 5, 2, 'Confirmar que recibió el resumen de transferencia.', 'administrativo', ${iso('-9 days')}, ${iso('-9 days')}),
  (6, 6, 4, 'Prefiere comunicación por correo.', 'preferencias', ${iso('-2 days')}, ${iso('-2 days')});
`);

statements.push(`
INSERT INTO patient_files
  (id, patient_id, object_key, original_name, mime_type, size, uploaded_by_id, created_at, updated_at)
VALUES
  (1, 1, 'patients/1/7f1c2b9e-4a1d-4d6f-9f0a-3c2b1a0d9e8f', 'informe-inicial.pdf',
   'application/pdf', 348211, 2, ${iso('-6 days')}, ${iso('-6 days')}),
  (2, 3, 'patients/3/2d8e4c10-91b7-4f5a-8c3d-6e5f4a3b2c1d', 'evaluacion.png',
   'image/png', 98432, 3, ${iso('-2 days')}, ${iso('-2 days')}),
  (3, 5, 'patients/5/9a7b6c5d-4e3f-2a1b-0c9d-8e7f6a5b4c3d', 'resumen-transferencia.docx',
   'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 52110, 2, ${iso('-9 days')}, ${iso('-9 days')});
`);

statements.push(`
INSERT INTO notifications
  (id, type, sender_id, recipient_id, title, message, scheduled_at, lead_days, is_read, read_at,
   created_at, updated_at)
VALUES
  (1, 'notification', 2, 3, 'Revisar expediente compartido',
   'Antes de la sesión de seguimiento.', ${iso('+1 day')}, 1, 0, NULL, ${iso('-1 day')}, ${iso('-1 day')}),
  (2, 'notification', 3, 2, 'Confirmar sesión de Jorge',
   'El paciente pidió confirmar la hora.', ${iso('-1 day')}, 2, 1, ${iso('-2 days')}, ${iso('-3 days')}, ${iso('-2 days')}),
  (3, 'note', 2, 5, 'Resumen de pacientes',
   'Revisa los pendientes de la semana.', ${iso('+2 days')}, 0, 0, NULL, ${iso('-1 day')}, ${iso('-1 day')}),
  (4, 'notification', 6, 1, 'Solicitud de tutor',
   'Bruno necesita que se le asigne un terapeuta tutor.', ${iso('+3 days')}, 3, 0, NULL, ${iso('-1 day')}, ${iso('-1 day')}),
  (5, 'note', 1, 2, 'Actualización de proceso',
   'Ya está disponible el nuevo contrato de API.', ${iso('+5 days')}, 0, 0, NULL, ${iso('-1 day')}, ${iso('-1 day')});
`);

const sql = statements.join('\n');
const temporaryFile = join(tmpdir(), `allport-seed-${randomBytes(8).toString('hex')}.sql`);
writeFileSync(temporaryFile, sql, { encoding: 'utf8', mode: 0o600 });

try {
  console.log('\nAplicando migraciones D1 locales...');
  applyMigrations({ database, local, persistTo });

  console.log('Insertando datos sintéticos...');
  executeD1File({ database, file: temporaryFile, local, persistTo });

  const foreignKeyProblems = queryD1({
    database,
    local,
    persistTo,
    sql: 'PRAGMA foreign_key_check;',
  });
  if (foreignKeyProblems.length > 0) {
    throw new Error(`foreign_key_check encontró ${foreignKeyProblems.length} problema(s).`);
  }

  const counts = queryD1({
    database,
    local,
    persistTo,
    sql: `
      SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM patients) AS patients,
        (SELECT COUNT(*) FROM patient_shares) AS shares,
        (SELECT COUNT(*) FROM patient_transfers) AS transfers,
        (SELECT COUNT(*) FROM sessions) AS sessions,
        (SELECT COUNT(*) FROM appointments) AS appointments,
        (SELECT COUNT(*) FROM quick_notes) AS quick_notes,
        (SELECT COUNT(*) FROM patient_files) AS files,
        (SELECT COUNT(*) FROM notifications) AS notifications;
    `,
  })[0];

  console.log('\nDatos sintéticos cargados correctamente.');
  console.log(`  usuarios: ${counts.users} | pacientes: ${counts.patients} | accesos: ${counts.shares} | auditoría: ${counts.transfers}`);
  console.log(`  sesiones: ${counts.sessions} | citas: ${counts.appointments} | notas: ${counts.quick_notes} | archivos: ${counts.files} | avisos: ${counts.notifications}`);
  console.log('  foreign_key_check: OK\n');

  console.log('Credenciales de desarrollo (se muestran solo en esta ejecución):');
  console.log('  rol        correo                    contraseña');
  console.log('  ---------  ------------------------  ----------------------');
  for (const user of users) {
    const role = user.role.padEnd(9);
    const email = user.email.padEnd(24);
    console.log(`  ${role}  ${email}  ${passwords.get(user.id)}`);
  }
  console.log('\nNo se guardaron contraseñas ni hashes utilizables en el repositorio.\n');
} catch (error) {
  console.error(`\nError al cargar el seed: ${error.message}`);
  process.exitCode = 1;
} finally {
  try {
    unlinkSync(temporaryFile);
  } catch {
    // Nada que limpiar.
  }
}
