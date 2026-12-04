#!/usr/bin/env node
/**
 * Alta segura del primer administrador de Allport.
 *
 * No hay contraseña por defecto, ni credenciales en el repositorio. El script
 * pide los datos, calcula un hash PBKDF2-SHA-256 local y ejecuta un INSERT
 * parametrizado a través de Wrangler (por archivo temporal, nunca por shell).
 *
 * Uso:
 *   npm run db:create-admin                 # D1 local (allport-db)
 *   npm run db:create-admin -- --remote     # D1 remoto de development
 *   npm run db:create-admin -- --env staging --remote
 *   npm run db:create-admin -- --env production --remote
 *
 * Para automatización se pueden usar ALLPORT_ADMIN_EMAIL,
 * ALLPORT_ADMIN_NAME y ALLPORT_ADMIN_PASSWORD (esta última no se imprime).
 */

import { randomBytes } from 'node:crypto';
import { unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { hashPassword, validateAdminPassword } from './lib/password.mjs';
import { applyMigrations, executeD1File, queryD1 } from './lib/wrangler.mjs';

const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(name);
const valueAfter = (name) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
};

const remote = hasFlag('--remote');
const envName = valueAfter('--env');
const local = !remote && !envName;
const database = envName ? `allport-db-${envName}` : 'allport-db';
const force = hasFlag('--force');
const assumeYes = hasFlag('--yes');

function fail(message) {
  console.error(`\nError: ${message}`);
  process.exit(1);
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function isValidEmail(email) {
  return email.length >= 3 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function ask(question) {
  const rl = readline.createInterface({ input, output });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

async function askHidden(question) {
  if (!input.isTTY) {
    fail('La contraseña debe venir en ALLPORT_ADMIN_PASSWORD cuando no hay terminal interactiva.');
  }

  output.write(question);
  const wasRaw = input.isRaw;
  input.setRawMode(true);
  input.resume();

  return new Promise((resolve) => {
    let value = '';

    const finish = () => {
      input.removeListener('data', onData);
      input.setRawMode(Boolean(wasRaw));
      input.pause();
      output.write('\n');
      resolve(value);
    };

    const onData = (chunk) => {
      const text = chunk.toString('utf8');
      for (const char of text) {
        if (char === '\u0003') {
          output.write('\n');
          input.setRawMode(Boolean(wasRaw));
          process.exit(130);
        }
        if (char === '\r' || char === '\n') {
          finish();
          return;
        }
        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
          continue;
        }
        if (char >= ' ') value += char;
      }
    };

    input.on('data', onData);
  });
}

async function confirmRemote() {
  if (local || assumeYes) return;
  console.log(`\nVas a escribir en D1 REMOTO (${database}).`);
  const answer = (await ask('Escribe el nombre del entorno para confirmar: ')).toLowerCase();
  const expected = envName ?? 'development';
  if (answer !== expected && answer !== 'si' && answer !== 'sí') {
    fail('Confirmación remota incorrecta. Operación cancelada.');
  }
}

async function main() {
  console.log('\nAllport — alta del primer administrador');
  console.log(`Destino: ${local ? 'D1 LOCAL' : `D1 REMOTO (${database})`}\n`);

  await confirmRemote();

  try {
    applyMigrations({ database, local, envName });
  } catch (error) {
    fail(`No se pudieron aplicar las migraciones: ${error.message.split('\n')[0]}`);
  }

  let adminCount;
  try {
    const rows = queryD1({
      database,
      local,
      envName,
      sql: "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = 1;",
    });
    adminCount = Number(rows[0]?.total ?? 0);
  } catch (error) {
    fail(
      'No se pudo consultar la tabla users después de aplicar las migraciones:\n' +
        `Detalle: ${error.message.split('\n')[0]}`,
    );
  }

  if (adminCount > 0 && !force) {
    fail(
      `Ya existe ${adminCount} administrador activo. Usa --force si necesitas crear otro ` +
        'administrador de emergencia.',
    );
  }

  const email = normalizeEmail(
    process.env.ALLPORT_ADMIN_EMAIL ?? (await ask('Correo del administrador: ')),
  );
  if (!isValidEmail(email)) fail('El correo no tiene un formato válido.');

  const fullName = (
    process.env.ALLPORT_ADMIN_NAME ?? (await ask('Nombre completo: '))
  ).trim();
  if (fullName.length < 2 || fullName.length > 100) {
    fail('El nombre debe tener entre 2 y 100 caracteres.');
  }

  const fromEnv = Boolean(process.env.ALLPORT_ADMIN_PASSWORD);
  const password = fromEnv
    ? process.env.ALLPORT_ADMIN_PASSWORD
    : await askHidden('Contraseña (12+ caracteres, mayúscula y dígito): ');

  const policyError = validateAdminPassword(password);
  if (policyError) fail(policyError);

  if (!fromEnv) {
    const confirmation = await askHidden('Repite la contraseña: ');
    if (confirmation !== password) fail('Las contraseñas no coinciden.');
  }

  const sql = [
    'PRAGMA foreign_keys = ON;',
    'INSERT INTO users (email, password_hash, full_name, role, tutor_id, is_active)',
    `VALUES (${sqlString(email)}, ${sqlString(hashPassword(password))}, ${sqlString(fullName)}, 'admin', NULL, 1);`,
    `SELECT id, email, full_name, role, created_at FROM users WHERE email = ${sqlString(email)};`,
  ].join('\n');

  const temporaryFile = join(tmpdir(), `allport-admin-${randomBytes(8).toString('hex')}.sql`);
  writeFileSync(temporaryFile, sql, { encoding: 'utf8', mode: 0o600 });

  try {
    executeD1File({ database, file: temporaryFile, local, envName });
  } catch (error) {
    fail(`No se pudo crear el administrador: ${error.message.split('\n')[0]}`);
  } finally {
    try {
      unlinkSync(temporaryFile);
    } catch {
      // El archivo temporal solo contiene un INSERT que ya se ejecutó.
    }
  }

  const rows = queryD1({
    database,
    local,
    envName,
    sql: `SELECT id, email, full_name, role, created_at FROM users WHERE email = ${sqlString(email)};`,
  });

  const created = rows[0];
  console.log('\nAdministrador creado correctamente.');
  console.log(`  id: ${created?.id ?? '(desconocido)'}`);
  console.log(`  email: ${email}`);
  console.log(`  nombre: ${fullName}`);
  console.log('\nLa contraseña no se ha guardado en el repositorio ni se muestra aquí.\n');
}

main().catch((error) => fail(error.stack ?? error.message));
