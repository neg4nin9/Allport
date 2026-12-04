#!/usr/bin/env node
/**
 * Verificación de la base D1: integridad, claves foráneas y conteos.
 *
 * Uso:
 *   npm run db:verify:local
 *   npm run db:verify:local -- --remote --env staging
 */

import { queryD1 } from './lib/wrangler.mjs';

const argv = process.argv.slice(2);
const valueAfter = (name) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
};

const envName = valueAfter('--env');
const remote = argv.includes('--remote') || Boolean(envName);
const local = !remote;
const database = envName ? `allport-db-${envName}` : 'allport-db';

function main() {
  console.log(`\nAllport — verificación de D1 (${local ? 'local' : `remoto: ${database}`})\n`);

  const foreignKeys = queryD1({ database, local, envName, sql: 'PRAGMA foreign_key_check;' });
  const counts = queryD1({
    database,
    local,
    envName,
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

  console.log(`  foreign_key_check:   ${foreignKeys.length === 0 ? 'OK' : `${foreignKeys.length} problema(s)`}`);
  console.log(`  usuarios: ${counts.users} | pacientes: ${counts.patients} | accesos: ${counts.shares} | auditoría: ${counts.transfers}`);
  console.log(`  sesiones: ${counts.sessions} | citas: ${counts.appointments} | notas: ${counts.quick_notes} | archivos: ${counts.files} | avisos: ${counts.notifications}\n`);

  if (foreignKeys.length > 0) {
    console.error(foreignKeys);
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error) {
  console.error(`\nNo se pudo verificar la base: ${error.message}\n`);
  process.exitCode = 1;
}
