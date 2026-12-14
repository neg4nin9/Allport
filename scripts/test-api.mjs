#!/usr/bin/env node
/**
 * Pruebas de integración de la API (Fase 13).
 *
 * Levanta `wrangler pages dev` sobre un estado D1/R2 local aislado, aplica las
 * migraciones desde cero, carga datos sintéticos con una contraseña efímera y
 * recorre todos los endpoints del contrato con los seis roles del seed.
 *
 * Uso:
 *   npm run test:api
 *   npm run test:api -- --keep-state
 *   npm run test:api -- --port 8791
 *
 * El script no toca `.wrangler/state` ni ningún entorno remoto.
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { projectRoot, applyMigrations, queryD1 } from './lib/wrangler.mjs';

const wranglerCli = resolve(projectRoot, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const seedScript = resolve(projectRoot, 'scripts', 'seed-dev.mjs');
const clientDist = resolve(projectRoot, 'client', 'dist');
const migrationsDirectory = resolve(projectRoot, 'functions', 'db', 'migrations');

const argv = process.argv.slice(2);
const keepState = argv.includes('--keep-state');
const portArg = argv.indexOf('--port');
const port = Number(portArg >= 0 ? argv[portArg + 1] : (process.env.ALLPORT_TEST_PORT ?? 8791));
const baseUrl = `http://127.0.0.1:${port}`;
const database = 'allport-db';
const persistTo = resolve(projectRoot, '.wrangler', 'state-phase13');
const TEST_PASSWORD = 'Test-Allport-1';

const state = {
  results: [],
  section: '',
  sessions: new Map(),
  admin: null,
};

// ── Runner ──────────────────────────────────────────────────────────────────

function startSection(name) {
  state.section = name;
  console.log(`\n${name}`);
}

async function test(name, fn) {
  try {
    await fn();
    state.results.push({ section: state.section, name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    state.results.push({ section: state.section, name, ok: false, error });
    console.log(`  ✗ ${name}`);
    console.log(`      ${error instanceof Error ? error.message : String(error)}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: esperado ${JSON.stringify(expected)}, recibido ${JSON.stringify(actual)}`);
  }
}

function assertIncludes(haystack, needle, message) {
  if (!String(haystack).includes(needle)) {
    throw new Error(`${message}: no se encontró ${JSON.stringify(needle)}`);
  }
}

function assertNotIncludes(haystack, needle, message) {
  if (String(haystack).includes(needle)) {
    throw new Error(`${message}: no debería incluir ${JSON.stringify(needle)}`);
  }
}

function assertRecentMigrationTables(context) {
  const tables = queryD1({
    database,
    local: true,
    persistTo,
    sql: `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations';`,
  });
  const tableNames = new Set(tables.map(({ name }) => name));

  for (const table of ['patient_audit_log', 'therapeutic_goals', 'session_templates']) {
    assert(tableNames.has(table), `${context}: existe la tabla ${table}`);
  }
}

// ── Cliente HTTP ────────────────────────────────────────────────────────────

function parseSessionCookie(response) {
  const raw = response.headers.get('set-cookie') ?? '';
  const match = raw.match(/allport_session=([^;]*)/i);
  return match ? match[1] : undefined;
}

async function api(method, path, options = {}) {
  const {
    as,
    token,
    body,
    headers = {},
    redirect = 'manual',
  } = options;

  const requestHeaders = new Headers(headers);
  const sessionToken = as ? state.sessions.get(as) : token;
  if (as && !sessionToken) throw new Error(`No hay sesión activa para ${as}`);
  if (sessionToken) requestHeaders.set('Cookie', `allport_session=${sessionToken}`);

  let payload;
  if (body !== undefined) {
    if (body instanceof FormData) {
      payload = body;
    } else if (typeof body === 'string' || body instanceof Uint8Array || Buffer.isBuffer(body)) {
      payload = body;
    } else {
      requestHeaders.set('Content-Type', 'application/json');
      payload = JSON.stringify(body);
    }
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: requestHeaders,
    body: payload,
    redirect,
  });

  const text = await response.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return {
    status: response.status,
    headers: response.headers,
    text,
    json,
    sessionCookie: parseSessionCookie(response),
  };
}

async function loginAs(key, email, password = TEST_PASSWORD, headers = {}) {
  const response = await api('POST', '/api/auth/login', {
    body: { email, password },
    headers,
  });
  expectStatus(response, 200, `login ${email}`);
  const token = response.sessionCookie;
  assert(token && token.length === 43, `login ${email}: cookie de sesión válida`);
  state.sessions.set(key, token);
  return response;
}

function expectStatus(response, expected, label) {
  if (response.status !== expected) {
    throw new Error(
      `${label}: se esperaba ${expected}, se recibió ${response.status} — ${response.text.slice(0, 300)}`,
    );
  }
}

function expectError(response, expected, label, errorLabel) {
  expectStatus(response, expected, label);
  if (errorLabel) assertEqual(response.json?.error, errorLabel, `${label}: etiqueta de error`);
  assert(response.json?.request_id, `${label}: request_id en el error`);
  assertEqual(
    response.json?.request_id,
    response.headers.get('x-request-id'),
    `${label}: request_id coincide con X-Request-Id`,
  );
}

function expectCommonHeaders(response, label, { download = false } = {}) {
  assert(response.headers.get('x-request-id')?.startsWith('req_'), `${label}: X-Request-Id`);
  assertEqual(response.headers.get('x-content-type-options'), 'nosniff', `${label}: nosniff`);
  assertEqual(response.headers.get('referrer-policy'), 'no-referrer', `${label}: referrer-policy`);
  const cache = response.headers.get('cache-control') ?? '';
  assert(cache.includes('no-store'), `${label}: Cache-Control no-store`);
  if (download) assert(cache.includes('private'), `${label}: descarga privada`);
}

function expectList(response, expectedTotal, label) {
  expectStatus(response, 200, label);
  assert(Array.isArray(response.json?.data), `${label}: data es un array`);
  assertEqual(response.json?.total, expectedTotal, `${label}: total`);
}

function expectPaginatedShape(response, label) {
  expectStatus(response, 200, label);
  assert(Array.isArray(response.json?.data), `${label}: data es un array`);
  for (const key of ['total', 'limit', 'offset']) {
    assert(typeof response.json?.[key] === 'number', `${label}: ${key} numérico`);
  }
}

// ── Preparación del entorno local ───────────────────────────────────────────

function prepareLocalState() {
  if (!existsSync(clientDist)) {
    throw new Error('Falta client/dist. Ejecuta `npm run build:client` antes de las pruebas.');
  }

  console.log('\nPreparando estado D1/R2 aislado...');
  rmSync(persistTo, { recursive: true, force: true });
  mkdirSync(persistTo, { recursive: true });

  // Aplicación limpia desde cero: todas las migraciones y las comprobaciones
  // de integridad se ejecutan sobre una base vacía.
  applyMigrations({ database, local: true, persistTo });

  assertRecentMigrationTables('migraciones');

  const migrations = queryD1({
    database,
    local: true,
    persistTo,
    sql: 'SELECT COUNT(*) AS total FROM d1_migrations;',
  });
  const migrationFiles = readdirSync(migrationsDirectory)
    .filter((file) => /^\d{4}_.+\.sql$/.test(file));
  assertEqual(
    Number(migrations[0]?.total),
    migrationFiles.length,
    `migraciones: ${migrationFiles.length} archivos aplicados`,
  );

  const foreignKeys = queryD1({
    database,
    local: true,
    persistTo,
    sql: 'PRAGMA foreign_key_check;',
  });
  assertEqual(foreignKeys.length, 0, 'migraciones: foreign_key_check');

  execFileSync(process.execPath, [seedScript, '--persist-to', persistTo], {
    cwd: projectRoot,
    env: { ...process.env, ALLPORT_SEED_PASSWORD: TEST_PASSWORD },
    stdio: 'pipe',
    encoding: 'utf8',
  });

  const counts = seedCounts();
  assertEqual(counts.users, 6, 'seed: usuarios');
  assertEqual(counts.patients, 6, 'seed: pacientes');
  assertEqual(counts.sessions, 7, 'seed: sesiones');
  assertEqual(counts.appointments, 7, 'seed: citas');
  assertEqual(counts.quick_notes, 6, 'seed: notas');
  assertEqual(counts.patient_files, 3, 'seed: archivos');
  assertEqual(counts.notifications, 5, 'seed: notificaciones');
}

function seedCounts() {
  const row = queryD1({
    database,
    local: true,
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
        (SELECT COUNT(*) FROM patient_files) AS patient_files,
        (SELECT COUNT(*) FROM notifications) AS notifications,
        (SELECT COUNT(*) FROM file_cleanup_queue) AS cleanup_queue;
    `,
  })[0];
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)]));
}

function startServer() {
  console.log(`\nIniciando wrangler pages dev en ${baseUrl}...`);
  const child = spawn(
    process.execPath,
    [
      wranglerCli,
      'pages',
      'dev',
      './client/dist',
      '--port',
      String(port),
      '--persist-to',
      persistTo,
      '--log-level',
      'error',
      '--show-interactive-dev-session=false',
    ],
    {
      cwd: projectRoot,
      env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  let output = '';
  const append = (chunk) => {
    output += chunk.toString();
    if (output.length > 20_000) output = output.slice(-20_000);
  };
  child.stdout.on('data', append);
  child.stderr.on('data', append);

  return { child, getOutput: () => output };
}

async function waitForHealth(server) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`wrangler pages dev terminó con código ${server.child.exitCode}.\n${server.getOutput()}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.status === 200) {
        const body = await response.json();
        assertEqual(body.status, 'ok', 'health: estado');
        assertEqual(body.bindings?.DB, true, 'health: binding DB');
        assertEqual(body.bindings?.FILES, true, 'health: binding FILES');
        return;
      }
    } catch {
      // El servidor aún no escucha; se reintenta.
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 500));
  }
  throw new Error(`Tiempo de espera agotado para ${baseUrl}.\n${server.getOutput()}`);
}

function stopServer(server) {
  if (!server) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.child.kill('SIGTERM');
  }
}

// ── Utilidades de datos de prueba ───────────────────────────────────────────

function isoDaysFromNow(days, hour = 10) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

function clinicToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function fileForm(patientId, name, content, type) {
  const form = new FormData();
  if (patientId !== undefined) form.set('patient_id', String(patientId));
  form.set('file', new File([content], name, { type }));
  return form;
}

// ── Suite ──────────────────────────────────────────────────────────────────

async function runSuite() {
  // Referencias que la suite va creando y limpiando.
  const lifecycle = { patientId: null };
  const extraPatientIds = [];
  const extraUserIds = [];
  const extraFileIds = [];

  startSection('0. Salud, autenticación y sesiones');

  await test('GET /api/health responde 200 con bindings y cabeceras comunes', async () => {
    const response = await api('GET', '/api/health');
    expectStatus(response, 200, 'health');
    expectCommonHeaders(response, 'health');
    assertEqual(response.json.status, 'ok', 'health: status');
    assertEqual(response.json.environment, 'development', 'health: environment');
    assertEqual(response.json.bindings.DB, true, 'health: DB');
    assertEqual(response.json.bindings.FILES, true, 'health: FILES');
  });

  await test('sesión ausente devuelve 401 con envoltorio y request_id', async () => {
    const response = await api('GET', '/api/auth/me');
    expectError(response, 401, 'me sin sesión', 'Unauthorized');
    assertEqual(response.json.message, 'Debes iniciar sesión para acceder a este recurso.', 'me: mensaje');
  });

  await test('X-Request-Id entrante válido se conserva y uno inválido se reemplaza', async () => {
    const kept = await api('GET', '/api/health', { headers: { 'X-Request-Id': 'fase13-request-0001' } });
    expectStatus(kept, 200, 'health request id');
    assertEqual(kept.headers.get('x-request-id'), 'fase13-request-0001', 'request id conservado');
    const replaced = await api('GET', '/api/health', { headers: { 'X-Request-Id': 'bad id!' } });
    expectStatus(replaced, 200, 'health request id inválido');
    assert(replaced.headers.get('x-request-id') !== 'bad id!', 'request id inválido reemplazado');
  });

  await test('login de los seis roles del seed devuelve usuario público y cookie segura', async () => {
    const users = [
      ['admin', 'admin@allport.test'],
      ['laura', 'laura@allport.test'],
      ['carlos', 'carlos@allport.test'],
      ['marta', 'marta@allport.test'],
      ['andrea', 'andrea@allport.test'],
      ['bruno', 'bruno@allport.test'],
    ];
    for (const [key, email] of users) {
      const response = await loginAs(key, email);
      assertEqual(response.json.user.email, email, `login ${email}: correo`);
      assert(!('password_hash' in response.json.user), `login ${email}: sin password_hash`);
      const cookie = response.headers.get('set-cookie') ?? '';
      assertIncludes(cookie, 'HttpOnly', `login ${email}: HttpOnly`);
      assertIncludes(cookie, 'Path=/', `login ${email}: Path`);
      assertIncludes(cookie, 'SameSite=Lax', `login ${email}: SameSite de desarrollo`);
      assertIncludes(cookie, 'Max-Age=86400', `login ${email}: Max-Age`);
    }
    state.admin = state.sessions.get('admin');
  });

  await test('credenciales incorrectas y correo inexistente devuelven 401 genérico', async () => {
    const wrong = await api('POST', '/api/auth/login', {
      body: { email: 'laura@allport.test', password: 'Incorrecta-1' },
    });
    expectError(wrong, 401, 'login incorrecto', 'Unauthorized');
    assertEqual(wrong.json.message, 'Correo o contraseña incorrectos.', 'login: mensaje genérico');

    const unknown = await api('POST', '/api/auth/login', {
      body: { email: 'nadie@allport.test', password: 'Incorrecta-1' },
    });
    expectError(unknown, 401, 'login inexistente', 'Unauthorized');
    assertEqual(unknown.json.message, 'Correo o contraseña incorrectos.', 'login inexistente: mensaje genérico');
  });

  await test('validación de login: campos faltantes y correo inválido', async () => {
    const missing = await api('POST', '/api/auth/login', { body: { email: 'laura@allport.test' } });
    expectError(missing, 400, 'login sin contraseña', 'Bad Request');
    assertIncludes(JSON.stringify(missing.json.details), 'password', 'login: detalle password');

    const invalid = await api('POST', '/api/auth/login', {
      body: { email: 'no-es-un-correo', password: 'x' },
    });
    expectError(invalid, 400, 'login correo inválido', 'Bad Request');
    assertIncludes(JSON.stringify(invalid.json.details), 'email', 'login: detalle email');
  });

  await test('límite de login: el sexto intento fallido responde 429', async () => {
    const headers = { 'CF-Connecting-IP': '198.51.100.77' };
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const response = await api('POST', '/api/auth/login', {
        body: { email: 'limite@allport.test', password: 'Incorrecta-1' },
        headers,
      });
      expectError(response, 401, `login fallido ${attempt}`, 'Unauthorized');
    }
    const blocked = await api('POST', '/api/auth/login', {
      body: { email: 'limite@allport.test', password: 'Incorrecta-1' },
      headers,
    });
    expectError(blocked, 429, 'login bloqueado', 'Too Many Requests');
    assert(Number(blocked.headers.get('retry-after')) > 0, 'login 429: Retry-After');
  });

  await test('GET /api/auth/me devuelve el usuario de la sesión', async () => {
    const response = await api('GET', '/api/auth/me', { as: 'laura' });
    expectStatus(response, 200, 'me');
    assertEqual(response.json.user.id, 2, 'me: id');
    assertEqual(response.json.user.role, 'therapist', 'me: rol');
    assert(!('password_hash' in response.json.user), 'me: sin password_hash');
  });

  await test('logout revoca la sesión, borra la cookie y es idempotente', async () => {
    await loginAs('adminLogout', 'admin@allport.test');
    const oldToken = state.sessions.get('adminLogout');
    const logout = await api('POST', '/api/auth/logout', { token: oldToken });
    expectStatus(logout, 200, 'logout');
    assertIncludes(logout.headers.get('set-cookie') ?? '', 'Max-Age=0', 'logout: cookie borrada');

    const after = await api('GET', '/api/auth/me', { token: oldToken });
    expectError(after, 401, 'me tras logout', 'Unauthorized');

    const again = await api('POST', '/api/auth/logout', { token: oldToken });
    expectStatus(again, 200, 'logout idempotente');
  });

  startSection('1. Usuarios y contraseñas');

  await test('GET /api/users: admin lista, otros roles reciben 403 y sin sesión 401', async () => {
    const admin = await api('GET', '/api/users', { as: 'admin' });
    expectList(admin, 6, 'users admin');
    assertEqual(admin.json.data[0].full_name, 'Ana Administradora', 'users: orden por nombre');
    assert(!admin.text.includes('password_hash'), 'users: sin hashes');

    const therapist = await api('GET', '/api/users', { as: 'laura' });
    expectError(therapist, 403, 'users terapeuta', 'Forbidden');
    const bruno = await api('GET', '/api/users', { as: 'bruno' });
    expectError(bruno, 403, 'users asistente sin tutor', 'Forbidden');
    const anon = await api('GET', '/api/users');
    expectError(anon, 401, 'users sin sesión', 'Unauthorized');
  });

  await test('GET /api/users: búsqueda, rol, paginación y validaciones', async () => {
    const search = await api('GET', '/api/users?search=laura', { as: 'admin' });
    expectList(search, 1, 'users búsqueda');

    const role = await api('GET', '/api/users?role=assistant', { as: 'admin' });
    expectList(role, 2, 'users filtro rol');

    const page = await api('GET', '/api/users?limit=2&offset=2', { as: 'admin' });
    expectPaginatedShape(page, 'users paginación');
    assertEqual(page.json.data.length, 2, 'users: tamaño de página');
    assertEqual(page.json.limit, 2, 'users: limit');
    assertEqual(page.json.offset, 2, 'users: offset');

    const badLimit = await api('GET', '/api/users?limit=0', { as: 'admin' });
    expectError(badLimit, 400, 'users limit inválido', 'Bad Request');
    const badRole = await api('GET', '/api/users?role=doctor', { as: 'admin' });
    expectError(badRole, 400, 'users rol inválido', 'Bad Request');
  });

  await test('GET /api/users/:id: válido, inexistente y parámetro inválido', async () => {
    const found = await api('GET', '/api/users/2', { as: 'admin' });
    expectStatus(found, 200, 'user 2');
    assertEqual(found.json.role, 'therapist', 'user 2: rol');

    const missing = await api('GET', '/api/users/9999', { as: 'admin' });
    expectError(missing, 404, 'user inexistente', 'Not Found');
    const invalid = await api('GET', '/api/users/abc', { as: 'admin' });
    expectError(invalid, 400, 'user id inválido', 'Bad Request');
  });

  await test('POST /api/users: alta, duplicados y política de contraseña/tutor', async () => {
    const created = await api('POST', '/api/users', {
      as: 'admin',
      body: {
        email: 'fase13.user@allport.test',
        password: 'Temp-User-1',
        full_name: 'Usuario Fase 13',
        role: 'therapist',
      },
    });
    expectStatus(created, 201, 'crear usuario');
    assert(created.json.id > 6, 'crear usuario: id nuevo');
    assert(!('password_hash' in created.json), 'crear usuario: sin hash');
    extraUserIds.push(created.json.id);

    const duplicate = await api('POST', '/api/users', {
      as: 'admin',
      body: {
        email: 'fase13.user@allport.test',
        password: 'Temp-User-1',
        full_name: 'Duplicado',
        role: 'therapist',
      },
    });
    expectError(duplicate, 409, 'usuario duplicado', 'Conflict');

    const weak = await api('POST', '/api/users', {
      as: 'admin',
      body: { email: 'weak@allport.test', password: 'weakpass', full_name: 'Débil', role: 'therapist' },
    });
    expectError(weak, 400, 'usuario contraseña débil', 'Bad Request');

    const tutorOnTherapist = await api('POST', '/api/users', {
      as: 'admin',
      body: {
        email: 'tutor.invalido@allport.test',
        password: 'Temp-User-1',
        full_name: 'Tutor Inválido',
        role: 'therapist',
        tutor_id: 2,
      },
    });
    expectError(tutorOnTherapist, 400, 'usuario tutor en rol no asistente', 'Bad Request');

    const invalidTutor = await api('POST', '/api/users', {
      as: 'admin',
      body: {
        email: 'asistente.invalido@allport.test',
        password: 'Temp-User-1',
        full_name: 'Asistente Inválido',
        role: 'assistant',
        tutor_id: 1,
      },
    });
    expectError(invalidTutor, 400, 'usuario tutor no terapeuta', 'Bad Request');
  });

  await test('PUT /api/users/:id: edición, cambio de rol y validaciones', async () => {
    const target = extraUserIds[0];
    const updated = await api('PUT', `/api/users/${target}`, {
      as: 'admin',
      body: { full_name: 'Usuario Fase 13B' },
    });
    expectStatus(updated, 200, 'editar usuario');
    assertEqual(updated.json.full_name, 'Usuario Fase 13B', 'editar usuario: nombre');

    const asAssistant = await api('PUT', `/api/users/${target}`, {
      as: 'admin',
      body: { role: 'assistant', tutor_id: 2 },
    });
    expectStatus(asAssistant, 200, 'usuario a asistente');
    assertEqual(asAssistant.json.tutor_id, 2, 'usuario: tutor asignado');
    assertEqual(asAssistant.json.tutor_name, 'Laura Méndez', 'usuario: nombre del tutor');

    const asTherapist = await api('PUT', `/api/users/${target}`, {
      as: 'admin',
      body: { role: 'therapist' },
    });
    expectStatus(asTherapist, 200, 'usuario a terapeuta');
    assertEqual(asTherapist.json.tutor_id, null, 'usuario: tutor limpiado');

    const duplicate = await api('PUT', `/api/users/${target}`, {
      as: 'admin',
      body: { email: 'admin@allport.test' },
    });
    expectError(duplicate, 409, 'editar usuario duplicado', 'Conflict');

    const empty = await api('PUT', `/api/users/${target}`, { as: 'admin', body: {} });
    expectError(empty, 400, 'editar usuario vacío', 'Bad Request');

    const missing = await api('PUT', '/api/users/9999', { as: 'admin', body: { full_name: 'Nadie' } });
    expectError(missing, 404, 'editar usuario inexistente', 'Not Found');

    const invalidTutor = await api('PUT', `/api/users/${target}`, {
      as: 'admin',
      body: { role: 'assistant', tutor_id: 1 },
    });
    expectError(invalidTutor, 400, 'editar tutor inválido', 'Bad Request');
  });

  await test('PUT /api/users/:id/password: propio, administrativo y revocación de sesiones', async () => {
    const target = extraUserIds[0];
    const email = 'fase13.user@allport.test';

    await loginAs('temp1', email, 'Temp-User-1');
    await loginAs('temp2', email, 'Temp-User-1');

    const wrongCurrent = await api('PUT', `/api/users/${target}/password`, {
      as: 'temp1',
      body: { current_password: 'No-Es-La-1', new_password: 'Temp-User-2', confirm_password: 'Temp-User-2' },
    });
    expectError(wrongCurrent, 400, 'contraseña actual incorrecta', 'Bad Request');

    const mismatch = await api('PUT', `/api/users/${target}/password`, {
      as: 'temp1',
      body: { current_password: 'Temp-User-1', new_password: 'Temp-User-2', confirm_password: 'Temp-User-3' },
    });
    expectError(mismatch, 400, 'confirmación distinta', 'Bad Request');

    const weak = await api('PUT', `/api/users/${target}/password`, {
      as: 'temp1',
      body: { current_password: 'Temp-User-1', new_password: 'debil', confirm_password: 'debil' },
    });
    expectError(weak, 400, 'nueva contraseña débil', 'Bad Request');

    const changed = await api('PUT', `/api/users/${target}/password`, {
      as: 'temp1',
      body: { current_password: 'Temp-User-1', new_password: 'Temp-User-2', confirm_password: 'Temp-User-2' },
    });
    expectStatus(changed, 200, 'cambio propio de contraseña');
    assertEqual(changed.json.message, 'Contraseña actualizada correctamente', 'cambio: mensaje');

    const kept = await api('GET', '/api/auth/me', { as: 'temp1' });
    expectStatus(kept, 200, 'sesión propia conservada');
    const revoked = await api('GET', '/api/auth/me', { as: 'temp2' });
    expectError(revoked, 401, 'otra sesión revocada', 'Unauthorized');

    const oldLogin = await api('POST', '/api/auth/login', { body: { email, password: 'Temp-User-1' } });
    expectError(oldLogin, 401, 'login con contraseña anterior', 'Unauthorized');
    await loginAs('temp3', email, 'Temp-User-2');

    const adminReset = await api('PUT', `/api/users/${target}/password`, {
      as: 'admin',
      body: { new_password: 'Temp-User-3', confirm_password: 'Temp-User-3' },
    });
    expectStatus(adminReset, 200, 'cambio administrativo de contraseña');

    const revokedByReset = await api('GET', '/api/auth/me', { as: 'temp3' });
    expectError(revokedByReset, 401, 'reset administrativo revoca sesiones', 'Unauthorized');

    await loginAs('temp4', email, 'Temp-User-3');
    const selfReset = await api('PUT', '/api/users/1/password', {
      as: 'temp4',
      body: { current_password: 'Temp-User-3', new_password: 'Otra-Clave-1', confirm_password: 'Otra-Clave-1' },
    });
    expectError(selfReset, 403, 'cambio de contraseña ajeno', 'Forbidden');
  });

  await test('DELETE /api/users/:id: autoborrado, usuario con pacientes y borrado válido', async () => {
    const self = await api('DELETE', '/api/users/1', { as: 'admin' });
    expectError(self, 400, 'borrar cuenta propia', 'Bad Request');

    const withPatients = await api('DELETE', '/api/users/2', { as: 'admin' });
    expectError(withPatients, 409, 'borrar terapeuta con pacientes', 'Conflict');

    const missing = await api('DELETE', '/api/users/9999', { as: 'admin' });
    expectError(missing, 404, 'borrar usuario inexistente', 'Not Found');

    const removed = await api('DELETE', `/api/users/${extraUserIds[0]}`, { as: 'admin' });
    expectStatus(removed, 200, 'borrar usuario temporal');
    extraUserIds.shift();
  });

  await test('DELETE /api/users/:id: borrar tutor deja al asistente sin tutor', async () => {
    const tutor = await api('POST', '/api/users', {
      as: 'admin',
      body: {
        email: 'fase13.tutor@allport.test',
        password: 'Temp-Tutor-1',
        full_name: 'Tutor Temporal',
        role: 'therapist',
      },
    });
    expectStatus(tutor, 201, 'crear tutor temporal');
    const assistant = await api('POST', '/api/users', {
      as: 'admin',
      body: {
        email: 'fase13.assistant@allport.test',
        password: 'Temp-Asst-1',
        full_name: 'Asistente Temporal',
        role: 'assistant',
        tutor_id: tutor.json.id,
      },
    });
    expectStatus(assistant, 201, 'crear asistente temporal');

    const removed = await api('DELETE', `/api/users/${tutor.json.id}`, { as: 'admin' });
    expectStatus(removed, 200, 'borrar tutor temporal');

    const after = await api('GET', `/api/users/${assistant.json.id}`, { as: 'admin' });
    expectStatus(after, 200, 'leer asistente tras borrar tutor');
    assertEqual(after.json.tutor_id, null, 'asistente: tutor limpiado por FK');

    const cleanup = await api('DELETE', `/api/users/${assistant.json.id}`, { as: 'admin' });
    expectStatus(cleanup, 200, 'borrar asistente temporal');
  });

  startSection('2. Pacientes');

  await test('GET /api/patients: totales por rol y orden determinista', async () => {
    const expectations = [
      ['admin', 6, 'Díaz'],
      ['laura', 4, 'Díaz'],
      ['carlos', 2, 'León'],
      ['marta', 2, 'Ortega'],
      ['andrea', 4, 'Díaz'],
    ];
    for (const [key, total, firstLastName] of expectations) {
      const response = await api('GET', '/api/patients', { as: key });
      expectList(response, total, `pacientes ${key}`);
      assertEqual(response.json.data[0].last_name, firstLastName, `pacientes ${key}: orden`);
    }
    const bruno = await api('GET', '/api/patients', { as: 'bruno' });
    expectError(bruno, 403, 'pacientes asistente sin tutor', 'Forbidden');
    const anon = await api('GET', '/api/patients');
    expectError(anon, 401, 'pacientes sin sesión', 'Unauthorized');
  });

  await test('GET /api/patients: búsqueda escapada y paginación', async () => {
    const search = await api('GET', '/api/patients?search=ruiz', { as: 'laura' });
    expectList(search, 1, 'pacientes búsqueda');

    const percent = await api('GET', '/api/patients?search=%25', { as: 'admin' });
    expectList(percent, 0, 'pacientes búsqueda escapada');

    const page = await api('GET', '/api/patients?limit=2&offset=1', { as: 'admin' });
    expectPaginatedShape(page, 'pacientes paginación');
    assertEqual(page.json.data.length, 2, 'pacientes: tamaño de página');

    const badLimit = await api('GET', '/api/patients?limit=0', { as: 'admin' });
    expectError(badLimit, 400, 'pacientes limit inválido', 'Bad Request');
  });

  await test('GET /api/patients: filtro therapist_id solo para admin', async () => {
    const admin = await api('GET', '/api/patients?therapist_id=2', { as: 'admin' });
    expectList(admin, 3, 'pacientes filtro responsable');

    const therapist = await api('GET', '/api/patients?therapist_id=2', { as: 'laura' });
    expectError(therapist, 400, 'pacientes filtro no admin', 'Bad Request');
  });

  await test('GET /api/patients/:id: matriz de acceso, 403 y 404', async () => {
    const matrix = [
      ['laura', 1, 200],
      ['marta', 1, 200],
      ['andrea', 1, 200],
      ['admin', 1, 200],
      ['carlos', 1, 403],
      ['bruno', 1, 403],
      ['carlos', 3, 200],
      ['laura', 3, 403],
    ];
    for (const [key, id, status] of matrix) {
      const response = await api('GET', `/api/patients/${id}`, { as: key });
      if (status === 200) expectStatus(response, 200, `paciente ${id} ${key}`);
      else expectError(response, status, `paciente ${id} ${key}`, 'Forbidden');
    }

    const missing = await api('GET', '/api/patients/9999', { as: 'admin' });
    expectError(missing, 404, 'paciente inexistente', 'Not Found');
    const invalid = await api('GET', '/api/patients/abc', { as: 'admin' });
    expectError(invalid, 400, 'paciente id inválido', 'Bad Request');
  });

  await test('POST /api/patients: asignación por rol, validaciones y 403 sin tutor', async () => {
    const created = await api('POST', '/api/patients', {
      as: 'admin',
      body: {
        first_name: 'Paciente',
        last_name: 'Fase 13',
        therapist_id: 2,
        dob: '1991-04-12',
        phone: '+52 55 0000 1111',
        email: 'paciente.fase13@example.test',
        medical_history: 'Datos sintéticos de prueba.',
      },
    });
    expectStatus(created, 201, 'crear paciente lifecycle');
    assertEqual(created.json.therapist_id, 2, 'crear paciente: responsable');
    lifecycle.patientId = created.json.id;

    const byTherapist = await api('POST', '/api/patients', {
      as: 'laura',
      body: { first_name: 'Creado', last_name: 'Por Terapeuta' },
    });
    expectStatus(byTherapist, 201, 'crear paciente como terapeuta');
    assertEqual(byTherapist.json.therapist_id, 2, 'crear paciente: terapeuta se asigna a sí mismo');
    extraPatientIds.push(byTherapist.json.id);

    const byAssistant = await api('POST', '/api/patients', {
      as: 'andrea',
      body: { first_name: 'Creado', last_name: 'Por Asistente' },
    });
    expectStatus(byAssistant, 201, 'crear paciente como asistente');
    assertEqual(byAssistant.json.therapist_id, 2, 'crear paciente: asistente usa tutor');
    extraPatientIds.push(byAssistant.json.id);

    const nonAdminAssign = await api('POST', '/api/patients', {
      as: 'laura',
      body: { first_name: 'No', last_name: 'Permitido', therapist_id: 3 },
    });
    expectError(nonAdminAssign, 400, 'crear paciente con responsable no admin', 'Bad Request');

    const futureDob = await api('POST', '/api/patients', {
      as: 'laura',
      body: { first_name: 'Futuro', last_name: 'Nacimiento', dob: '2999-01-01' },
    });
    expectError(futureDob, 400, 'crear paciente dob futura', 'Bad Request');

    const invalidEmail = await api('POST', '/api/patients', {
      as: 'laura',
      body: { first_name: 'Correo', last_name: 'Inválido', email: 'no-es-correo' },
    });
    expectError(invalidEmail, 400, 'crear paciente email inválido', 'Bad Request');

    const missingNames = await api('POST', '/api/patients', { as: 'laura', body: { first_name: 'Solo' } });
    expectError(missingNames, 400, 'crear paciente sin apellido', 'Bad Request');

    const bruno = await api('POST', '/api/patients', {
      as: 'bruno',
      body: { first_name: 'Sin', last_name: 'Tutor' },
    });
    expectError(bruno, 403, 'crear paciente asistente sin tutor', 'Forbidden');
  });

  await test('PUT /api/patients/:id: edición, responsable no modificable y validaciones', async () => {
    const updated = await api('PUT', `/api/patients/${lifecycle.patientId}`, {
      as: 'laura',
      body: { phone: '+52 55 9999 0000', medical_history: 'Historia actualizada.' },
    });
    expectStatus(updated, 200, 'editar paciente');
    assertEqual(updated.json.phone, '+52 55 9999 0000', 'editar paciente: teléfono');

    const therapistChange = await api('PUT', `/api/patients/${lifecycle.patientId}`, {
      as: 'laura',
      body: { therapist_id: 3 },
    });
    expectError(therapistChange, 400, 'cambiar responsable por PUT', 'Bad Request');

    const futureDob = await api('PUT', `/api/patients/${lifecycle.patientId}`, {
      as: 'laura',
      body: { dob: '2999-01-01' },
    });
    expectError(futureDob, 400, 'editar paciente dob futura', 'Bad Request');

    const empty = await api('PUT', `/api/patients/${lifecycle.patientId}`, { as: 'laura', body: {} });
    expectError(empty, 400, 'editar paciente vacío', 'Bad Request');

    const outOfScope = await api('PUT', `/api/patients/${lifecycle.patientId}`, {
      as: 'carlos',
      body: { phone: '+52 55 1234 0000' },
    });
    expectError(outOfScope, 403, 'editar paciente sin acceso', 'Forbidden');

    const missing = await api('PUT', '/api/patients/9999', { as: 'admin', body: { phone: 'x' } });
    expectError(missing, 404, 'editar paciente inexistente', 'Not Found');
  });

  await test('DELETE /api/patients/:id: archivado, restauración y purga', async () => {
    const temp = await api('POST', '/api/patients', {
      as: 'admin',
      body: { first_name: 'Borrar', last_name: 'Pronto', therapist_id: 2 },
    });
    expectStatus(temp, 201, 'crear paciente para archivar');
    assertEqual(temp.json.status, 'active', 'paciente nuevo: status activo');

    const shared = await api('POST', `/api/patients/${temp.json.id}/share`, {
      as: 'laura',
      body: { therapist_id: 3 },
    });
    expectStatus(shared, 201, 'compartir paciente para probar archivo');

    const sharedTherapist = await api('DELETE', `/api/patients/${temp.json.id}`, { as: 'carlos' });
    expectError(sharedTherapist, 403, 'archivar paciente con acceso compartido', 'Forbidden');

    const asTherapist = await api('DELETE', `/api/patients/${temp.json.id}`, { as: 'laura' });
    expectStatus(asTherapist, 200, 'archivar paciente como terapeuta responsable');
    assertEqual(asTherapist.json.patient.status, 'archived', 'archivar paciente: status');

    const active = await api('GET', '/api/patients?search=Borrar', { as: 'admin' });
    expectStatus(active, 200, 'listado activo tras archivar');
    assertEqual(active.json.total, 0, 'archivar oculta del listado principal');

    const archived = await api('GET', '/api/patients?status=archived&search=Borrar', { as: 'admin' });
    expectStatus(archived, 200, 'listado archivados');
    assertEqual(archived.json.total, 1, 'archivar mueve a la papelera');
    assertEqual(archived.json.data[0].status, 'archived', 'listado archivados: status');

    const wrongOwner = await api('POST', `/api/patients/${temp.json.id}/restore`, { as: 'carlos' });
    expectError(wrongOwner, 403, 'restaurar como terapeuta ajeno', 'Forbidden');

    const restored = await api('POST', `/api/patients/${temp.json.id}/restore`, { as: 'laura' });
    expectStatus(restored, 200, 'restaurar como terapeuta responsable');
    assertEqual(restored.json.patient.status, 'active', 'restaurar paciente: status');

    const asAdmin = await api('DELETE', `/api/patients/${temp.json.id}`, { as: 'admin' });
    expectStatus(asAdmin, 200, 'archivar paciente como admin');

    const purged = await api('DELETE', `/api/patients/${temp.json.id}?permanent=true`, { as: 'admin' });
    expectStatus(purged, 200, 'eliminar definitivamente desde la papelera');

    const again = await api('GET', `/api/patients/${temp.json.id}`, { as: 'admin' });
    expectError(again, 404, 'paciente purgado ya no existe', 'Not Found');
  });

  startSection('3. Accesos compartidos, revocación y auditoría');

  await test('GET /api/patients/:id/sharing: visibilidad y contenido', async () => {
    const owner = await api('GET', '/api/patients/1/sharing', { as: 'laura' });
    expectStatus(owner, 200, 'sharing owner');
    assertEqual(owner.json.patient_id, 1, 'sharing: paciente');
    assertEqual(owner.json.therapist_name, 'Laura Méndez', 'sharing: responsable');
    assert(owner.json.shares.some((share) => share.therapist_id === 4), 'sharing: comparte con Marta');

    const shared = await api('GET', '/api/patients/1/sharing', { as: 'marta' });
    expectStatus(shared, 200, 'sharing shared therapist');
    const assistant = await api('GET', '/api/patients/1/sharing', { as: 'andrea' });
    expectStatus(assistant, 200, 'sharing assistant del tutor');
    const admin = await api('GET', '/api/patients/1/sharing', { as: 'admin' });
    expectStatus(admin, 200, 'sharing admin');
    const carlos = await api('GET', '/api/patients/1/sharing', { as: 'carlos' });
    expectError(carlos, 403, 'sharing sin acceso', 'Forbidden');
    const bruno = await api('GET', '/api/patients/1/sharing', { as: 'bruno' });
    expectError(bruno, 403, 'sharing asistente sin tutor', 'Forbidden');
    const missing = await api('GET', '/api/patients/9999/sharing', { as: 'admin' });
    expectError(missing, 404, 'sharing paciente inexistente', 'Not Found');
  });

  await test('POST /api/patients/:id/share: alta, duplicado y validaciones de destino', async () => {
    const adminShare = await api('POST', `/api/patients/${lifecycle.patientId}/share`, {
      as: 'admin',
      body: { therapist_id: 3 },
    });
    expectStatus(adminShare, 201, 'compartir con Carlos');
    assertEqual(adminShare.json.share.therapist_id, 3, 'compartir: terapeuta');
    assertEqual(adminShare.json.transfer.action, 'share', 'compartir: auditoría');

    const carlosView = await api('GET', `/api/patients/${lifecycle.patientId}`, { as: 'carlos' });
    expectStatus(carlosView, 200, 'Carlos ve el paciente compartido');

    const duplicate = await api('POST', `/api/patients/${lifecycle.patientId}/share`, {
      as: 'admin',
      body: { therapist_id: 3 },
    });
    expectError(duplicate, 409, 'compartir duplicado', 'Conflict');

    const owner = await api('POST', `/api/patients/${lifecycle.patientId}/share`, {
      as: 'laura',
      body: { therapist_id: 2 },
    });
    expectError(owner, 400, 'compartir con el responsable', 'Bad Request');

    const assistant = await api('POST', `/api/patients/${lifecycle.patientId}/share`, {
      as: 'laura',
      body: { therapist_id: 5 },
    });
    expectError(assistant, 400, 'compartir con asistente', 'Bad Request');

    const sharedCannotShare = await api('POST', `/api/patients/${lifecycle.patientId}/share`, {
      as: 'carlos',
      body: { therapist_id: 4 },
    });
    expectError(sharedCannotShare, 403, 'compartir sin ser responsable', 'Forbidden');

    const martaShare = await api('POST', `/api/patients/${lifecycle.patientId}/share`, {
      as: 'laura',
      body: { therapist_id: 4 },
    });
    expectStatus(martaShare, 201, 'compartir con Marta');
  });

  await test('DELETE /api/patients/:id/share/:therapistId: revocación y auditoría', async () => {
    const sharedCannotRevoke = await api('DELETE', `/api/patients/${lifecycle.patientId}/share/4`, {
      as: 'carlos',
    });
    expectError(sharedCannotRevoke, 403, 'revocar sin ser responsable', 'Forbidden');

    const revoke = await api('DELETE', `/api/patients/${lifecycle.patientId}/share/3`, { as: 'laura' });
    expectStatus(revoke, 200, 'revocar acceso a Carlos');
    assertEqual(revoke.json.therapist_id, 3, 'revocar: terapeuta');

    const carlosAfter = await api('GET', `/api/patients/${lifecycle.patientId}`, { as: 'carlos' });
    expectError(carlosAfter, 403, 'Carlos pierde acceso', 'Forbidden');

    const again = await api('DELETE', `/api/patients/${lifecycle.patientId}/share/3`, { as: 'laura' });
    expectError(again, 404, 'revocar acceso inexistente', 'Not Found');

    const revokeMarta = await api('DELETE', `/api/patients/${lifecycle.patientId}/share/4`, { as: 'laura' });
    expectStatus(revokeMarta, 200, 'revocar acceso a Marta');
  });

  await test('POST /api/patients/:id/transfer: cambio de responsable y auditoría', async () => {
    const transferred = await api('POST', `/api/patients/${lifecycle.patientId}/transfer`, {
      as: 'laura',
      body: { therapist_id: 3 },
    });
    expectStatus(transferred, 200, 'transferir paciente');
    assertEqual(transferred.json.patient.therapist_id, 3, 'transferir: nuevo responsable');
    assertEqual(transferred.json.transfer.action, 'transfer', 'transferir: auditoría');

    const oldOwner = await api('GET', `/api/patients/${lifecycle.patientId}`, { as: 'laura' });
    expectError(oldOwner, 403, 'responsable anterior pierde acceso', 'Forbidden');

    const newOwner = await api('GET', `/api/patients/${lifecycle.patientId}`, { as: 'carlos' });
    expectStatus(newOwner, 200, 'nuevo responsable ve el paciente');

    const same = await api('POST', `/api/patients/${lifecycle.patientId}/transfer`, {
      as: 'carlos',
      body: { therapist_id: 3 },
    });
    expectError(same, 400, 'transferir al mismo responsable', 'Bad Request');

    const invalidTarget = await api('POST', `/api/patients/${lifecycle.patientId}/transfer`, {
      as: 'carlos',
      body: { therapist_id: 5 },
    });
    expectError(invalidTarget, 400, 'transferir a asistente', 'Bad Request');

    const oldOwnerCannot = await api('POST', `/api/patients/${lifecycle.patientId}/transfer`, {
      as: 'laura',
      body: { therapist_id: 2 },
    });
    expectError(oldOwnerCannot, 403, 'transferir sin ser responsable', 'Forbidden');

    const back = await api('POST', `/api/patients/${lifecycle.patientId}/transfer`, {
      as: 'carlos',
      body: { therapist_id: 2 },
    });
    expectStatus(back, 200, 'devolver paciente a Laura');
    assertEqual(back.json.patient.therapist_id, 2, 'devolver: responsable');
  });

  startSection('4. Sesiones clínicas');

  await test('GET /api/sessions: totales por rol y filtros', async () => {
    const expectations = [
      ['admin', 7],
      ['laura', 5],
      ['carlos', 2],
      ['marta', 3],
      ['andrea', 5],
    ];
    for (const [key, total] of expectations) {
      const response = await api('GET', '/api/sessions', { as: key });
      expectList(response, total, `sesiones ${key}`);
    }
    const bruno = await api('GET', '/api/sessions', { as: 'bruno' });
    expectError(bruno, 403, 'sesiones asistente sin tutor', 'Forbidden');

    const byPatient = await api('GET', '/api/sessions?patient_id=1', { as: 'laura' });
    expectList(byPatient, 2, 'sesiones filtro paciente');
    const byTherapist = await api('GET', '/api/sessions?therapist_id=2', { as: 'admin' });
    expectList(byTherapist, 5, 'sesiones filtro terapeuta');
    const future = await api('GET', '/api/sessions?from_date=2999-01-01', { as: 'admin' });
    expectList(future, 0, 'sesiones desde fecha futura');
    const past = await api('GET', '/api/sessions?to_date=1999-01-01', { as: 'admin' });
    expectList(past, 0, 'sesiones hasta fecha pasada');
    const invalidRange = await api('GET', '/api/sessions?from_date=2999-01-01&to_date=1999-01-01', {
      as: 'admin',
    });
    expectError(invalidRange, 400, 'sesiones rango inválido', 'Bad Request');
    const outOfScope = await api('GET', '/api/sessions?patient_id=3', { as: 'laura' });
    expectError(outOfScope, 403, 'sesiones filtro paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/sessions?patient_id=9999', { as: 'admin' });
    expectError(missing, 404, 'sesiones filtro paciente inexistente', 'Not Found');
    const badLimit = await api('GET', '/api/sessions?limit=0', { as: 'admin' });
    expectError(badLimit, 400, 'sesiones limit inválido', 'Bad Request');
  });

  await test('GET /api/sessions/:id: acceso al paciente, 404 e id inválido', async () => {
    const visible = await api('GET', '/api/sessions/1', { as: 'laura' });
    expectStatus(visible, 200, 'sesión 1');
    const foreign = await api('GET', '/api/sessions/4', { as: 'laura' });
    expectError(foreign, 403, 'sesión de paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/sessions/9999', { as: 'admin' });
    expectError(missing, 404, 'sesión inexistente', 'Not Found');
    const invalid = await api('GET', '/api/sessions/abc', { as: 'admin' });
    expectError(invalid, 400, 'sesión id inválido', 'Bad Request');
  });

  let lauraSessionId;
  let ignoredSessionId;
  let adminSessionId;
  let futureSessionId;
  let carlosP4SessionId;

  await test('POST /api/sessions: autor, SOAP, fechas y permisos', async () => {
    const created = await api('POST', '/api/sessions', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        session_date: isoDaysFromNow(-1),
        subjective: 'Subjetivo de prueba.',
        objective: 'Objetivo de prueba.',
        assessment: 'Evaluación de prueba.',
        plan: 'Plan de prueba.',
        general_notes: 'Notas generales.',
      },
    });
    expectStatus(created, 201, 'crear sesión');
    assertEqual(created.json.therapist_id, 2, 'crear sesión: autor');
    lauraSessionId = created.json.id;

    const ignoredTherapist = await api('POST', '/api/sessions', {
      as: 'laura',
      body: { patient_id: lifecycle.patientId, therapist_id: 3, subjective: 'No reasigna.' },
    });
    expectStatus(ignoredTherapist, 201, 'sesión de terapeuta ignora therapist_id');
    assertEqual(ignoredTherapist.json.therapist_id, 2, 'sesión: therapist_id ignorado');
    ignoredSessionId = ignoredTherapist.json.id;

    const adminCreated = await api('POST', '/api/sessions', {
      as: 'admin',
      body: { patient_id: lifecycle.patientId, therapist_id: 3, assessment: 'Creada por admin.' },
    });
    expectStatus(adminCreated, 201, 'sesión creada por admin');
    assertEqual(adminCreated.json.therapist_id, 3, 'sesión admin: terapeuta elegido');
    adminSessionId = adminCreated.json.id;

    const future = await api('POST', '/api/sessions', {
      as: 'admin',
      body: { patient_id: lifecycle.patientId, session_date: isoDaysFromNow(2), plan: 'Futura.' },
    });
    expectStatus(future, 201, 'sesión futura de admin');
    futureSessionId = future.json.id;

    const futureTherapist = await api('POST', '/api/sessions', {
      as: 'laura',
      body: { patient_id: lifecycle.patientId, session_date: isoDaysFromNow(2), plan: 'No.' },
    });
    expectError(futureTherapist, 400, 'sesión futura de terapeuta', 'Bad Request');

    const tooLong = await api('POST', '/api/sessions', {
      as: 'laura',
      body: { patient_id: lifecycle.patientId, subjective: 'x'.repeat(20_001) },
    });
    expectError(tooLong, 400, 'sesión nota demasiado larga', 'Bad Request');

    const outOfScope = await api('POST', '/api/sessions', {
      as: 'laura',
      body: { patient_id: 6, assessment: 'Ajeno.' },
    });
    expectError(outOfScope, 403, 'sesión paciente ajeno', 'Forbidden');

    const missing = await api('POST', '/api/sessions', {
      as: 'laura',
      body: { patient_id: 9999, assessment: 'Inexistente.' },
    });
    expectError(missing, 404, 'sesión paciente inexistente', 'Not Found');

    const bruno = await api('POST', '/api/sessions', {
      as: 'bruno',
      body: { patient_id: 1, assessment: 'Sin tutor.' },
    });
    expectError(bruno, 403, 'sesión asistente sin tutor', 'Forbidden');
  });

  await test('PUT /api/sessions/:id: autor, responsable, compartido y campos inmutables', async () => {
    const byAuthor = await api('PUT', `/api/sessions/${lauraSessionId}`, {
      as: 'laura',
      body: { plan: 'Plan actualizado.' },
    });
    expectStatus(byAuthor, 200, 'editar sesión como autora');
    assertEqual(byAuthor.json.plan, 'Plan actualizado.', 'editar sesión: plan');

    const byOwner = await api('PUT', `/api/sessions/${adminSessionId}`, {
      as: 'laura',
      body: { general_notes: 'Editada por la responsable.' },
    });
    expectStatus(byOwner, 200, 'responsable edita sesión de otro autor');

    const patientChange = await api('PUT', `/api/sessions/${lauraSessionId}`, {
      as: 'laura',
      body: { patient_id: 2 },
    });
    expectError(patientChange, 400, 'cambiar paciente de sesión', 'Bad Request');
    const therapistChange = await api('PUT', `/api/sessions/${lauraSessionId}`, {
      as: 'laura',
      body: { therapist_id: 3 },
    });
    expectError(therapistChange, 400, 'cambiar terapeuta de sesión', 'Bad Request');
    const empty = await api('PUT', `/api/sessions/${lauraSessionId}`, { as: 'laura', body: {} });
    expectError(empty, 400, 'editar sesión vacía', 'Bad Request');
    const future = await api('PUT', `/api/sessions/${lauraSessionId}`, {
      as: 'laura',
      body: { session_date: isoDaysFromNow(2) },
    });
    expectError(future, 400, 'editar sesión a fecha futura', 'Bad Request');
    const missing = await api('PUT', '/api/sessions/9999', { as: 'laura', body: { plan: 'x' } });
    expectError(missing, 404, 'editar sesión inexistente', 'Not Found');

    const carlosSession = await api('POST', '/api/sessions', {
      as: 'carlos',
      body: { patient_id: 4, assessment: 'Sesión de Carlos en paciente compartido.' },
    });
    expectStatus(carlosSession, 201, 'Carlos crea sesión en paciente compartido');
    carlosP4SessionId = carlosSession.json.id;

    const sharedCannotEdit = await api('PUT', `/api/sessions/${carlosP4SessionId}`, {
      as: 'laura',
      body: { plan: 'Intento de Laura.' },
    });
    expectError(sharedCannotEdit, 403, 'compartido no edita sesión ajena', 'Forbidden');
  });

  await test('DELETE /api/sessions/:id: autor, responsable, admin y 403 compartido', async () => {
    const sharedCannotDelete = await api('DELETE', `/api/sessions/${carlosP4SessionId}`, { as: 'laura' });
    expectError(sharedCannotDelete, 403, 'compartido no borra sesión ajena', 'Forbidden');

    const authorDelete = await api('DELETE', `/api/sessions/${carlosP4SessionId}`, { as: 'carlos' });
    expectStatus(authorDelete, 200, 'autor borra su sesión');

    const ownDelete = await api('DELETE', `/api/sessions/${lauraSessionId}`, { as: 'laura' });
    expectStatus(ownDelete, 200, 'autora borra su sesión');

    const adminDelete = await api('DELETE', `/api/sessions/${adminSessionId}`, { as: 'admin' });
    expectStatus(adminDelete, 200, 'admin borra sesión');

    const ignoredDelete = await api('DELETE', `/api/sessions/${ignoredSessionId}`, { as: 'laura' });
    expectStatus(ignoredDelete, 200, 'autora borra sesión con therapist_id ignorado');

    const futureDelete = await api('DELETE', `/api/sessions/${futureSessionId}`, { as: 'admin' });
    expectStatus(futureDelete, 200, 'admin borra sesión futura');

    const missing = await api('DELETE', '/api/sessions/9999', { as: 'admin' });
    expectError(missing, 404, 'borrar sesión inexistente', 'Not Found');
  });

  await test('GET /api/patients/:patientId/sessions: listado anidado y permisos', async () => {
    const own = await api('GET', `/api/patients/${lifecycle.patientId}/sessions`, { as: 'laura' });
    expectList(own, 0, 'sesiones anidadas tras limpieza');
    const foreign = await api('GET', '/api/patients/3/sessions', { as: 'laura' });
    expectError(foreign, 403, 'sesiones anidadas paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/patients/9999/sessions', { as: 'admin' });
    expectError(missing, 404, 'sesiones anidadas paciente inexistente', 'Not Found');
    const invalidLimit = await api('GET', `/api/patients/${lifecycle.patientId}/sessions?limit=0`, {
      as: 'laura',
    });
    expectError(invalidLimit, 400, 'sesiones anidadas limit inválido', 'Bad Request');
  });

  startSection('5. Citas y agenda');

  await test('GET /api/appointments: totales, filtros, estados y fechas', async () => {
    const expectations = [
      ['admin', 7],
      ['laura', 5],
      ['carlos', 2],
      ['marta', 3],
      ['andrea', 5],
    ];
    for (const [key, total] of expectations) {
      const response = await api('GET', '/api/appointments', { as: key });
      expectList(response, total, `citas ${key}`);
    }
    const bruno = await api('GET', '/api/appointments', { as: 'bruno' });
    expectError(bruno, 403, 'citas asistente sin tutor', 'Forbidden');

    const byPatient = await api('GET', '/api/appointments?patient_id=1', { as: 'laura' });
    expectList(byPatient, 2, 'citas filtro paciente');
    const byStatus = await api('GET', '/api/appointments?status=confirmed', { as: 'admin' });
    expectList(byStatus, 2, 'citas filtro estado');
    const byTherapist = await api('GET', '/api/appointments?therapist_id=2', { as: 'admin' });
    expectList(byTherapist, 5, 'citas filtro terapeuta');
    const future = await api('GET', '/api/appointments?startDate=2999-01-01', { as: 'admin' });
    expectList(future, 0, 'citas desde fecha futura');
    const past = await api('GET', '/api/appointments?endDate=1999-01-01', { as: 'admin' });
    expectList(past, 0, 'citas hasta fecha pasada');
    const invalidStatus = await api('GET', '/api/appointments?status=unknown', { as: 'admin' });
    expectError(invalidStatus, 400, 'citas estado inválido', 'Bad Request');
    const invalidRange = await api(
      'GET',
      '/api/appointments?startDate=2999-01-01&endDate=1999-01-01',
      { as: 'admin' },
    );
    expectError(invalidRange, 400, 'citas rango inválido', 'Bad Request');
    const outOfScope = await api('GET', '/api/appointments?patient_id=3', { as: 'laura' });
    expectError(outOfScope, 403, 'citas filtro paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/appointments?patient_id=9999', { as: 'admin' });
    expectError(missing, 404, 'citas filtro paciente inexistente', 'Not Found');
    const badLimit = await api('GET', '/api/appointments?limit=0', { as: 'admin' });
    expectError(badLimit, 400, 'citas limit inválido', 'Bad Request');
  });

  await test('GET /api/appointments/:id: acceso, 404 e id inválido', async () => {
    const visible = await api('GET', '/api/appointments/1', { as: 'laura' });
    expectStatus(visible, 200, 'cita 1');
    const foreign = await api('GET', '/api/appointments/3', { as: 'laura' });
    expectError(foreign, 403, 'cita de paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/appointments/9999', { as: 'admin' });
    expectError(missing, 404, 'cita inexistente', 'Not Found');
    const invalid = await api('GET', '/api/appointments/abc', { as: 'admin' });
    expectError(invalid, 400, 'cita id inválido', 'Bad Request');
  });

  let appointmentId;
  let adjacentAppointmentId;
  let adminAppointmentId;
  let assistantAppointmentId;
  let pendingAppointmentId;

  await test('POST /api/appointments: creación, solapamiento, adyacencia y validaciones', async () => {
    const start = '2030-01-01T10:00:00.000Z';
    const end = '2030-01-01T11:00:00.000Z';
    const created = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Cita Fase 13',
        start_datetime: start,
        end_datetime: end,
      },
    });
    expectStatus(created, 201, 'crear cita');
    assertEqual(created.json.therapist_id, 2, 'crear cita: terapeuta');
    assertEqual(created.json.status, 'confirmed', 'crear cita: estado por defecto');
    appointmentId = created.json.id;

    const overlap = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Solapada',
        start_datetime: '2030-01-01T10:30:00.000Z',
        end_datetime: '2030-01-01T11:30:00.000Z',
      },
    });
    expectError(overlap, 409, 'cita solapada', 'Conflict');
    assertEqual(overlap.json.details?.[0]?.conflict_id, appointmentId, 'cita solapada: conflict_id');

    const adjacent = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Adyacente',
        start_datetime: '2030-01-01T11:00:00.000Z',
        end_datetime: '2030-01-01T12:00:00.000Z',
      },
    });
    expectStatus(adjacent, 201, 'cita adyacente permitida');
    adjacentAppointmentId = adjacent.json.id;

    const otherTherapist = await api('POST', '/api/appointments', {
      as: 'admin',
      body: {
        patient_id: lifecycle.patientId,
        therapist_id: 3,
        title: 'Otro terapeuta a la misma hora',
        start_datetime: '2030-01-01T10:30:00.000Z',
        end_datetime: '2030-01-01T11:30:00.000Z',
      },
    });
    expectStatus(otherTherapist, 201, 'cita de otro terapeuta a la misma hora');
    adminAppointmentId = otherTherapist.json.id;

    const assistant = await api('POST', '/api/appointments', {
      as: 'andrea',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Cita creada por asistente',
        start_datetime: '2030-02-01T10:00:00.000Z',
        end_datetime: '2030-02-01T11:00:00.000Z',
      },
    });
    expectStatus(assistant, 201, 'asistente crea cita');
    assertEqual(assistant.json.therapist_id, 2, 'cita asistente: terapeuta tutor');
    assistantAppointmentId = assistant.json.id;

    const pending = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Cita pendiente',
        start_datetime: '2030-03-01T10:00:00.000Z',
        end_datetime: '2030-03-01T11:00:00.000Z',
        status: 'pending',
      },
    });
    expectStatus(pending, 201, 'crear cita pendiente');
    pendingAppointmentId = pending.json.id;

    const invalidInterval = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Inválida',
        start_datetime: '2030-04-01T11:00:00.000Z',
        end_datetime: '2030-04-01T11:00:00.000Z',
      },
    });
    expectError(invalidInterval, 400, 'cita fin no posterior', 'Bad Request');

    const invalidColor = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Color inválido',
        start_datetime: '2030-04-01T10:00:00.000Z',
        end_datetime: '2030-04-01T11:00:00.000Z',
        type_color: 'azul',
      },
    });
    expectError(invalidColor, 400, 'cita color inválido', 'Bad Request');

    const invalidStatus = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Estado inválido',
        start_datetime: '2030-04-02T10:00:00.000Z',
        end_datetime: '2030-04-02T11:00:00.000Z',
        status: 'unknown',
      },
    });
    expectError(invalidStatus, 400, 'cita estado inválido al crear', 'Bad Request');

    const outOfScope = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: 6,
        title: 'Ajena',
        start_datetime: '2030-04-03T10:00:00.000Z',
        end_datetime: '2030-04-03T11:00:00.000Z',
      },
    });
    expectError(outOfScope, 403, 'cita paciente ajeno', 'Forbidden');

    const missing = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: 9999,
        title: 'Inexistente',
        start_datetime: '2030-04-04T10:00:00.000Z',
        end_datetime: '2030-04-04T11:00:00.000Z',
      },
    });
    expectError(missing, 404, 'cita paciente inexistente', 'Not Found');

    const bruno = await api('POST', '/api/appointments', {
      as: 'bruno',
      body: {
        patient_id: 1,
        title: 'Sin tutor',
        start_datetime: '2030-04-05T10:00:00.000Z',
        end_datetime: '2030-04-05T11:00:00.000Z',
      },
    });
    expectError(bruno, 403, 'cita asistente sin tutor', 'Forbidden');
  });

  await test('PUT/PATCH /api/appointments/:id: edición, reasignación y solapamiento', async () => {
    const edited = await api('PATCH', `/api/appointments/${appointmentId}`, {
      as: 'laura',
      body: { title: 'Cita editada', notes: 'Nota editada.' },
    });
    expectStatus(edited, 200, 'editar cita');
    assertEqual(edited.json.title, 'Cita editada', 'editar cita: título');

    const nonAdminReassign = await api('PUT', `/api/appointments/${appointmentId}`, {
      as: 'laura',
      body: { therapist_id: 3 },
    });
    expectError(nonAdminReassign, 403, 'reasignar cita sin admin', 'Forbidden');

    const adminReassign = await api('PUT', `/api/appointments/${appointmentId}`, {
      as: 'admin',
      body: { therapist_id: 4 },
    });
    expectStatus(adminReassign, 200, 'admin reasigna cita');
    assertEqual(adminReassign.json.therapist_id, 4, 'cita: terapeuta reasignado');

    const back = await api('PUT', `/api/appointments/${appointmentId}`, {
      as: 'admin',
      body: { therapist_id: 2 },
    });
    expectStatus(back, 200, 'admin devuelve cita a Laura');

    const overlap = await api('PUT', `/api/appointments/${adjacentAppointmentId}`, {
      as: 'laura',
      body: { start_datetime: '2030-01-01T10:30:00.000Z' },
    });
    expectError(overlap, 409, 'editar cita con solapamiento', 'Conflict');

    const selfExclusion = await api('PUT', `/api/appointments/${appointmentId}`, {
      as: 'laura',
      body: {
        start_datetime: '2030-01-01T10:00:00.000Z',
        end_datetime: '2030-01-01T11:00:00.000Z',
      },
    });
    expectStatus(selfExclusion, 200, 'editar cita sin conflicto consigo misma');

    const invalidInterval = await api('PUT', `/api/appointments/${appointmentId}`, {
      as: 'laura',
      body: { end_datetime: '2030-01-01T09:00:00.000Z' },
    });
    expectError(invalidInterval, 400, 'editar intervalo inválido', 'Bad Request');

    const empty = await api('PUT', `/api/appointments/${appointmentId}`, { as: 'laura', body: {} });
    expectError(empty, 400, 'editar cita vacía', 'Bad Request');

    const missing = await api('PUT', '/api/appointments/9999', { as: 'laura', body: { title: 'x' } });
    expectError(missing, 404, 'editar cita inexistente', 'Not Found');
  });

  await test('PATCH /api/appointments/:id/status: transiciones permitidas y terminales', async () => {
    const confirm = await api('PATCH', `/api/appointments/${pendingAppointmentId}/status`, {
      as: 'laura',
      body: { status: 'confirmed' },
    });
    expectStatus(confirm, 200, 'cita pending a confirmed');
    assertEqual(confirm.json.status, 'confirmed', 'cita: estado confirmed');

    const cancel = await api('PATCH', `/api/appointments/${pendingAppointmentId}/status`, {
      as: 'laura',
      body: { status: 'cancelled' },
    });
    expectStatus(cancel, 200, 'cita confirmed a cancelled');

    const reopen = await api('PATCH', `/api/appointments/${pendingAppointmentId}/status`, {
      as: 'laura',
      body: { status: 'pending' },
    });
    expectStatus(reopen, 200, 'cita cancelled a pending');

    const noShow = await api('PATCH', `/api/appointments/${pendingAppointmentId}/status`, {
      as: 'laura',
      body: { status: 'no_show' },
    });
    expectStatus(noShow, 200, 'cita pending a no_show');

    const fromNoShow = await api('PATCH', `/api/appointments/${pendingAppointmentId}/status`, {
      as: 'laura',
      body: { status: 'pending' },
    });
    expectStatus(fromNoShow, 200, 'cita no_show a pending');

    const complete = await api('PATCH', `/api/appointments/${appointmentId}/status`, {
      as: 'laura',
      body: { status: 'completed' },
    });
    expectStatus(complete, 200, 'cita confirmed a completed');

    const terminal = await api('PATCH', `/api/appointments/${appointmentId}/status`, {
      as: 'laura',
      body: { status: 'cancelled' },
    });
    expectError(terminal, 400, 'cita completed es terminal', 'Bad Request');

    const invalid = await api('PATCH', `/api/appointments/${appointmentId}/status`, {
      as: 'laura',
      body: { status: 'unknown' },
    });
    expectError(invalid, 400, 'cita estado inválido', 'Bad Request');

    const missing = await api('PATCH', '/api/appointments/9999/status', {
      as: 'laura',
      body: { status: 'pending' },
    });
    expectError(missing, 404, 'cita inexistente al cambiar estado', 'Not Found');
  });

  await test('DELETE /api/appointments/:id: permisos y borrado', async () => {
    const carlosAppointment = await api('POST', '/api/appointments', {
      as: 'carlos',
      body: {
        patient_id: 4,
        title: 'Cita de Carlos en paciente compartido',
        start_datetime: '2030-05-01T10:00:00.000Z',
        end_datetime: '2030-05-01T11:00:00.000Z',
      },
    });
    expectStatus(carlosAppointment, 201, 'cita de Carlos en paciente compartido');

    const sharedCannotDelete = await api('DELETE', `/api/appointments/${carlosAppointment.json.id}`, {
      as: 'laura',
    });
    expectError(sharedCannotDelete, 403, 'compartido no borra cita ajena', 'Forbidden');

    const authorDelete = await api('DELETE', `/api/appointments/${carlosAppointment.json.id}`, {
      as: 'carlos',
    });
    expectStatus(authorDelete, 200, 'autor borra su cita');

    const adminDelete = await api('DELETE', `/api/appointments/${adminAppointmentId}`, { as: 'admin' });
    expectStatus(adminDelete, 200, 'admin borra cita');

    const adjacentDelete = await api('DELETE', `/api/appointments/${adjacentAppointmentId}`, { as: 'laura' });
    expectStatus(adjacentDelete, 200, 'responsable de cita borra');

    const assistantCannot = await api('DELETE', `/api/appointments/${assistantAppointmentId}`, {
      as: 'andrea',
    });
    expectError(assistantCannot, 403, 'asistente no borra cita del tutor', 'Forbidden');
    const ownerDelete = await api('DELETE', `/api/appointments/${assistantAppointmentId}`, { as: 'laura' });
    expectStatus(ownerDelete, 200, 'responsable del paciente borra cita');

    const completedDelete = await api('DELETE', `/api/appointments/${appointmentId}`, { as: 'laura' });
    expectStatus(completedDelete, 200, 'borrar cita completada');

    const pendingDelete = await api('DELETE', `/api/appointments/${pendingAppointmentId}`, { as: 'laura' });
    expectStatus(pendingDelete, 200, 'borrar cita de transiciones');

    const missing = await api('DELETE', '/api/appointments/9999', { as: 'admin' });
    expectError(missing, 404, 'borrar cita inexistente', 'Not Found');
  });

  await test('Citas recurrentes: creación, conflictos, edición single/following/series y conservación de completed', async () => {
    // 1. Cita individual en la 2da ocurrencia para provocar conflicto
    const blocker = await api('POST', '/api/appointments', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Bloqueo intermedio',
        start_datetime: '2031-06-09T15:00:00.000Z',
        end_datetime: '2031-06-09T16:00:00.000Z',
      },
    });
    expectStatus(blocker, 201, 'crear cita bloqueadora');

    // 2. Intentar crear serie semanal de 4 sesiones (2031-06-02, 09, 16, 23 a las 09:00 America/Mexico_City = 15:00Z)
    const conflictRes = await api('POST', '/api/appointments/series', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Terapia semanal',
        frequency: 'weekly',
        starts_on: '2031-06-02',
        local_start_time: '09:00',
        duration_minutes: 60,
        max_occurrences: 4,
      },
    });
    expectError(conflictRes, 409, 'serie detecta conflicto intermedio', 'Conflict');
    assertEqual(conflictRes.json.details?.conflicts?.length, 1, 'serie devuelve 1 conflicto');

    // 3. Reintentar con skip_conflicts: true -> crea 3 sesiones y omite 2031-06-09
    const skippedRes = await api('POST', '/api/appointments/series', {
      as: 'laura',
      body: {
        patient_id: lifecycle.patientId,
        title: 'Terapia semanal',
        frequency: 'weekly',
        starts_on: '2031-06-02',
        local_start_time: '09:00',
        duration_minutes: 60,
        max_occurrences: 4,
        skip_conflicts: true,
      },
    });
    expectStatus(skippedRes, 201, 'serie con skip_conflicts');
    assertEqual(skippedRes.json.appointments?.length, 3, 'serie omitiendo conflicto crea 3 citas');
    assertEqual(skippedRes.json.skipped_dates?.length, 1, 'serie reporta 1 fecha omitida');

    const occ1 = skippedRes.json.appointments[0];
    const occ2 = skippedRes.json.appointments[1];
    const occ3 = skippedRes.json.appointments[2];

    // Borrar bloqueador para no estorbar
    expectStatus(await api('DELETE', `/api/appointments/${blocker.json.id}`, { as: 'laura' }), 200, 'limpiar bloqueador');

    // 4. Marcar occ1 como completed para verificar conservación clínica
    const completedOcc1 = await api('PATCH', `/api/appointments/${occ1.id}/status`, {
      as: 'laura',
      body: { status: 'completed' },
    });
    expectStatus(completedOcc1, 200, 'marcar primera ocurrencia completed');

    // 5. Editar occ2 con scope=single -> marca is_exception = 1
    const singleEdit = await api('PUT', `/api/appointments/${occ2.id}?scope=single`, {
      as: 'laura',
      body: { title: 'Excepción puntual', notes: 'Cambio único' },
    });
    expectStatus(singleEdit, 200, 'edición single en serie');
    assertEqual(singleEdit.json.is_exception, 1, 'edición single marca is_exception=1');
    assertEqual(singleEdit.json.title, 'Excepción puntual', 'edición single cambia título');

    // 6. Editar occ2 con scope=following -> cambia occ2 y occ3 a nueva serie, conserva occ1
    const followingEdit = await api('PUT', `/api/appointments/${occ2.id}?scope=following`, {
      as: 'laura',
      body: { title: 'Serie ajustada', notes: 'Desde occ2' },
    });
    expectStatus(followingEdit, 200, 'edición following en serie');

    // Verificar que occ1 sigue completed con título original
    const checkOcc1 = await api('GET', `/api/appointments/${occ1.id}`, { as: 'laura' });
    expectStatus(checkOcc1, 200, 'consultar occ1 tras following');
    assertEqual(checkOcc1.json.status, 'completed', 'occ1 conserva status completed');
    assertEqual(checkOcc1.json.title, 'Terapia semanal', 'occ1 conserva título original');

    // 7. Eliminar nueva serie con scope=series -> borra citas no completed, conserva si hubiera completed
    const newOccId = followingEdit.json.appointments?.[0]?.id ?? followingEdit.json.id;
    const deleteNewSeries = await api('DELETE', `/api/appointments/${newOccId}?scope=series`, {
      as: 'laura',
    });
    expectStatus(deleteNewSeries, 200, 'eliminar nueva serie completa');

    // 8. Intentar DELETE scope=series en serie original -> conserva occ1 porque está completed
    const deleteOrigSeries = await api('DELETE', `/api/appointments/${occ1.id}?scope=series`, {
      as: 'laura',
    });
    expectStatus(deleteOrigSeries, 200, 'delete series respeta completed');
    const stillCompleted = await api('GET', `/api/appointments/${occ1.id}`, { as: 'laura' });
    expectStatus(stillCompleted, 200, 'occ1 completed sigue existiendo tras delete series');

    // Limpieza final de occ1 para dejar paciente en 0 citas
    expectStatus(await api('DELETE', `/api/appointments/${occ1.id}`, { as: 'laura' }), 200, 'limpiar occ1');
  });

  await test('GET /api/patients/:patientId/appointments: listado anidado y permisos', async () => {
    const own = await api('GET', `/api/patients/${lifecycle.patientId}/appointments`, { as: 'laura' });
    expectList(own, 0, 'citas anidadas tras limpieza');
    const foreign = await api('GET', '/api/patients/3/appointments', { as: 'laura' });
    expectError(foreign, 403, 'citas anidadas paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/patients/9999/appointments', { as: 'admin' });
    expectError(missing, 404, 'citas anidadas paciente inexistente', 'Not Found');
    const invalidStatus = await api('GET', `/api/patients/${lifecycle.patientId}/appointments?status=x`, {
      as: 'laura',
    });
    expectError(invalidStatus, 400, 'citas anidadas estado inválido', 'Bad Request');
  });

  startSection('6. Notas rápidas');

  await test('GET /api/quick-notes: totales, filtros y paginación', async () => {
    const expectations = [
      ['admin', 6],
      ['laura', 4],
      ['carlos', 2],
      ['marta', 2],
      ['andrea', 4],
    ];
    for (const [key, total] of expectations) {
      const response = await api('GET', '/api/quick-notes', { as: key });
      expectList(response, total, `notas ${key}`);
    }
    const bruno = await api('GET', '/api/quick-notes', { as: 'bruno' });
    expectError(bruno, 403, 'notas asistente sin tutor', 'Forbidden');

    const byPatient = await api('GET', '/api/quick-notes?patient_id=1', { as: 'laura' });
    expectList(byPatient, 1, 'notas filtro paciente');
    const byCategory = await api('GET', '/api/quick-notes?category_tag=seguimiento', { as: 'admin' });
    expectList(byCategory, 2, 'notas filtro categoría');
    const search = await api('GET', '/api/quick-notes?search=respiraci%C3%B3n', { as: 'admin' });
    expectList(search, 1, 'notas búsqueda');
    const escaped = await api('GET', '/api/quick-notes?search=%25', { as: 'admin' });
    expectList(escaped, 0, 'notas búsqueda escapada');
    const outOfScope = await api('GET', '/api/quick-notes?patient_id=3', { as: 'laura' });
    expectError(outOfScope, 403, 'notas filtro paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/quick-notes?patient_id=9999', { as: 'admin' });
    expectError(missing, 404, 'notas filtro paciente inexistente', 'Not Found');
    const badLimit = await api('GET', '/api/quick-notes?limit=0', { as: 'admin' });
    expectError(badLimit, 400, 'notas limit inválido', 'Bad Request');
  });

  await test('GET /api/quick-notes/:id: acceso, 404 e id inválido', async () => {
    const visible = await api('GET', '/api/quick-notes/1', { as: 'laura' });
    expectStatus(visible, 200, 'nota 1');
    const foreign = await api('GET', '/api/quick-notes/3', { as: 'laura' });
    expectError(foreign, 403, 'nota de paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/quick-notes/9999', { as: 'admin' });
    expectError(missing, 404, 'nota inexistente', 'Not Found');
    const invalid = await api('GET', '/api/quick-notes/abc', { as: 'admin' });
    expectError(invalid, 400, 'nota id inválido', 'Bad Request');
  });

  let noteId;
  let nestedNoteId;

  await test('POST /api/quick-notes: creación, valores por defecto y validaciones', async () => {
    const created = await api('POST', '/api/quick-notes', {
      as: 'laura',
      body: { patient_id: lifecycle.patientId, content: 'Nota de prueba Fase 13.' },
    });
    expectStatus(created, 201, 'crear nota');
    assertEqual(created.json.category_tag, 'general', 'crear nota: categoría por defecto');
    noteId = created.json.id;

    const nested = await api('POST', `/api/patients/${lifecycle.patientId}/quick-notes`, {
      as: 'andrea',
      body: { content: 'Nota anidada de prueba.', category_tag: 'seguimiento' },
    });
    expectStatus(nested, 201, 'crear nota anidada');
    assertEqual(nested.json.patient_id, lifecycle.patientId, 'nota anidada: paciente de la ruta');
    nestedNoteId = nested.json.id;

    const mismatch = await api('POST', `/api/patients/${lifecycle.patientId}/quick-notes`, {
      as: 'laura',
      body: { content: 'Paciente distinto.', patient_id: 2 },
    });
    expectError(mismatch, 400, 'nota anidada patient_id discrepante', 'Bad Request');

    const outOfScope = await api('POST', '/api/quick-notes', {
      as: 'laura',
      body: { patient_id: 6, content: 'Ajena.' },
    });
    expectError(outOfScope, 403, 'nota paciente ajeno', 'Forbidden');

    const missing = await api('POST', '/api/quick-notes', {
      as: 'laura',
      body: { patient_id: 9999, content: 'Inexistente.' },
    });
    expectError(missing, 404, 'nota paciente inexistente', 'Not Found');

    const empty = await api('POST', '/api/quick-notes', {
      as: 'laura',
      body: { patient_id: lifecycle.patientId, content: '   ' },
    });
    expectError(empty, 400, 'nota contenido vacío', 'Bad Request');

    const bruno = await api('POST', '/api/quick-notes', {
      as: 'bruno',
      body: { patient_id: 1, content: 'Sin tutor.' },
    });
    expectError(bruno, 403, 'nota asistente sin tutor', 'Forbidden');
  });

  await test('PUT/PATCH /api/quick-notes/:id: edición y validaciones', async () => {
    const put = await api('PUT', `/api/quick-notes/${noteId}`, {
      as: 'laura',
      body: { content: 'Contenido actualizado.' },
    });
    expectStatus(put, 200, 'editar nota PUT');
    assertEqual(put.json.content, 'Contenido actualizado.', 'editar nota: contenido');

    const patch = await api('PATCH', `/api/quick-notes/${noteId}`, {
      as: 'laura',
      body: { category_tag: 'preferencias' },
    });
    expectStatus(patch, 200, 'editar nota PATCH');
    assertEqual(patch.json.category_tag, 'preferencias', 'editar nota: categoría');

    const empty = await api('PUT', `/api/quick-notes/${noteId}`, { as: 'laura', body: {} });
    expectError(empty, 400, 'editar nota vacía', 'Bad Request');

    const missing = await api('PUT', '/api/quick-notes/9999', { as: 'laura', body: { content: 'x' } });
    expectError(missing, 404, 'editar nota inexistente', 'Not Found');

    const foreign = await api('PUT', '/api/quick-notes/3', { as: 'laura', body: { content: 'x' } });
    expectError(foreign, 403, 'editar nota de paciente ajeno', 'Forbidden');
  });

  await test('DELETE /api/quick-notes/:id: borrado y permisos', async () => {
    const foreign = await api('DELETE', '/api/quick-notes/3', { as: 'laura' });
    expectError(foreign, 403, 'borrar nota de paciente ajeno', 'Forbidden');

    const removed = await api('DELETE', `/api/quick-notes/${noteId}`, { as: 'laura' });
    expectStatus(removed, 200, 'borrar nota');
    const nestedRemoved = await api('DELETE', `/api/quick-notes/${nestedNoteId}`, { as: 'andrea' });
    expectStatus(nestedRemoved, 200, 'borrar nota anidada');

    const missing = await api('DELETE', '/api/quick-notes/9999', { as: 'laura' });
    expectError(missing, 404, 'borrar nota inexistente', 'Not Found');
  });

  await test('GET /api/patients/:patientId/quick-notes: listado anidado', async () => {
    const own = await api('GET', `/api/patients/${lifecycle.patientId}/quick-notes`, { as: 'laura' });
    expectList(own, 0, 'notas anidadas tras limpieza');
    const foreign = await api('GET', '/api/patients/3/quick-notes', { as: 'laura' });
    expectError(foreign, 403, 'notas anidadas paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/patients/9999/quick-notes', { as: 'admin' });
    expectError(missing, 404, 'notas anidadas paciente inexistente', 'Not Found');
  });

  startSection('7. Archivos clínicos y R2');

  await test('GET /api/files: totales, filename solo admin y filtros', async () => {
    const expectations = [
      ['admin', 3],
      ['laura', 2],
      ['carlos', 1],
      ['marta', 1],
      ['andrea', 2],
    ];
    for (const [key, total] of expectations) {
      const response = await api('GET', '/api/files', { as: key });
      expectList(response, total, `archivos ${key}`);
      if (key === 'admin') assert(response.json.data.every((file) => file.filename), 'archivos admin: filename');
      else assert(response.json.data.every((file) => !('filename' in file)), `archivos ${key}: sin object_key`);
    }
    const bruno = await api('GET', '/api/files', { as: 'bruno' });
    expectError(bruno, 403, 'archivos asistente sin tutor', 'Forbidden');

    const search = await api('GET', '/api/files?search=informe', { as: 'admin' });
    expectList(search, 1, 'archivos búsqueda');
    const byPatient = await api('GET', '/api/files?patient_id=1', { as: 'laura' });
    expectList(byPatient, 1, 'archivos filtro paciente');
    const outOfScope = await api('GET', '/api/files?patient_id=3', { as: 'laura' });
    expectError(outOfScope, 403, 'archivos filtro paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/files?patient_id=9999', { as: 'admin' });
    expectError(missing, 404, 'archivos filtro paciente inexistente', 'Not Found');
    const badLimit = await api('GET', '/api/files?limit=0', { as: 'admin' });
    expectError(badLimit, 400, 'archivos limit inválido', 'Bad Request');
  });

  await test('GET /api/files/:id: metadatos, acceso y 404', async () => {
    const visible = await api('GET', '/api/files/1', { as: 'laura' });
    expectStatus(visible, 200, 'archivo 1');
    assert(!('filename' in visible.json), 'archivo no admin: sin object_key');
    const admin = await api('GET', '/api/files/1', { as: 'admin' });
    expectStatus(admin, 200, 'archivo 1 admin');
    assert(/^patients\/1\/[0-9a-f-]{36}$/.test(admin.json.filename), 'archivo admin: object_key');
    const foreign = await api('GET', '/api/files/2', { as: 'laura' });
    expectError(foreign, 403, 'archivo de paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/files/9999', { as: 'admin' });
    expectError(missing, 404, 'archivo inexistente', 'Not Found');
    const invalid = await api('GET', '/api/files/abc', { as: 'admin' });
    expectError(invalid, 400, 'archivo id inválido', 'Bad Request');
  });

  await test('POST /api/files/upload y descarga: ciclo completo R2/D1', async () => {
    const upload = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm(lifecycle.patientId, 'nota-fase13.txt', 'hola fase 13', 'text/plain'),
    });
    expectStatus(upload, 201, 'subir archivo');
    assertEqual(upload.json.original_name, 'nota-fase13.txt', 'subir archivo: nombre');
    assertEqual(upload.json.mime_type, 'text/plain', 'subir archivo: MIME');
    assertEqual(upload.json.size, 12, 'subir archivo: tamaño');
    assert(!('filename' in upload.json), 'subir archivo no admin: sin object_key');
    extraFileIds.push(upload.json.id);

    const adminMeta = await api('GET', `/api/files/${upload.json.id}`, { as: 'admin' });
    expectStatus(adminMeta, 200, 'metadatos del archivo subido');
    assert(
      new RegExp(`^patients/${lifecycle.patientId}/[0-9a-f-]{36}$`).test(adminMeta.json.filename),
      'archivo subido: clave R2 por paciente sin extensión',
    );

    const download = await api('GET', `/api/files/${upload.json.id}/download`, {
      as: 'laura',
      // El proxy de desarrollo comprime si se anuncia gzip y, en ese caso,
      // reemplaza Content-Length por Transfer-Encoding. La cabecera del
      // contrato se comprueba sin compresión.
      headers: { 'Accept-Encoding': 'identity' },
    });
    expectStatus(download, 200, 'descargar archivo');
    expectCommonHeaders(download, 'descarga', { download: true });
    assertEqual(download.headers.get('content-type'), 'text/plain', 'descarga: Content-Type');
    assertEqual(download.headers.get('content-length'), '12', 'descarga: Content-Length');
    assertIncludes(download.headers.get('content-disposition') ?? '', 'nota-fase13.txt', 'descarga: nombre');
    assertIncludes(download.headers.get('content-disposition') ?? '', "filename*=UTF-8''", 'descarga: filename*');
    assertEqual(download.headers.get('content-security-policy'), 'sandbox', 'descarga: CSP sandbox');
    assertEqual(download.text, 'hola fase 13', 'descarga: cuerpo íntegro');

    const seedMissing = await api('GET', '/api/files/1/download', { as: 'laura' });
    expectError(seedMissing, 404, 'descarga de objeto R2 ausente', 'Not Found');
  });

  await test('POST /api/patients/:patientId/files: subida anidada y validaciones', async () => {
    const nested = await api('POST', `/api/patients/${lifecycle.patientId}/files`, {
      as: 'laura',
      body: fileForm(undefined, 'anidado.txt', 'anidado', 'text/plain'),
    });
    expectStatus(nested, 201, 'subir archivo anidado');
    extraFileIds.push(nested.json.id);

    const mismatch = await api('POST', `/api/patients/${lifecycle.patientId}/files`, {
      as: 'laura',
      body: fileForm(2, 'discrepante.txt', 'x', 'text/plain'),
    });
    expectError(mismatch, 400, 'subida anidada patient_id discrepante', 'Bad Request');

    const noFile = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: (() => {
        const form = new FormData();
        form.set('patient_id', String(lifecycle.patientId));
        return form;
      })(),
    });
    expectError(noFile, 400, 'subida sin archivo', 'Bad Request');

    const noPatient = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: (() => {
        const form = new FormData();
        form.set('file', new File(['x'], 'x.txt', { type: 'text/plain' }));
        return form;
      })(),
    });
    expectError(noPatient, 400, 'subida sin patient_id', 'Bad Request');

    const invalidPatient = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm('abc', 'x.txt', 'x', 'text/plain'),
    });
    expectError(invalidPatient, 400, 'subida patient_id inválido', 'Bad Request');

    const blocked = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm(lifecycle.patientId, 'malware.exe', 'x', 'application/octet-stream'),
    });
    expectError(blocked, 415, 'subida extensión bloqueada', 'Unsupported Media Type');

    const mismatchMime = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm(lifecycle.patientId, 'documento.txt', 'x', 'application/pdf'),
    });
    expectError(mismatchMime, 415, 'subida MIME/extensión discordantes', 'Unsupported Media Type');

    const notMultipart = await api('POST', '/api/files/upload', {
      as: 'laura',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patient_id: lifecycle.patientId }),
    });
    expectError(notMultipart, 415, 'subida no multipart', 'Unsupported Media Type');

    const oversized = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm(lifecycle.patientId, 'grande.txt', Buffer.alloc(26_214_401, 97), 'text/plain'),
    });
    expectError(oversized, 413, 'subida superior a 25 MiB', 'Payload Too Large');

    const outOfScope = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm(6, 'ajeno.txt', 'x', 'text/plain'),
    });
    expectError(outOfScope, 403, 'subida a paciente ajeno', 'Forbidden');

    const missing = await api('POST', '/api/files/upload', {
      as: 'laura',
      body: fileForm(9999, 'inexistente.txt', 'x', 'text/plain'),
    });
    expectError(missing, 404, 'subida a paciente inexistente', 'Not Found');

    const bruno = await api('POST', '/api/files/upload', {
      as: 'bruno',
      body: fileForm(1, 'sin-tutor.txt', 'x', 'text/plain'),
    });
    expectError(bruno, 403, 'subida asistente sin tutor', 'Forbidden');
  });

  await test('DELETE /api/files/:id: permisos, borrado y descarga posterior 404', async () => {
    const carlosFile = await api('POST', '/api/patients/4/files', {
      as: 'carlos',
      body: fileForm(undefined, 'compartido.txt', 'compartido', 'text/plain'),
    });
    expectStatus(carlosFile, 201, 'Carlos sube archivo a paciente compartido');

    const sharedCannotDelete = await api('DELETE', `/api/files/${carlosFile.json.id}`, { as: 'laura' });
    expectError(sharedCannotDelete, 403, 'compartido no borra archivo ajeno', 'Forbidden');
    const ownerDelete = await api('DELETE', `/api/files/${carlosFile.json.id}`, { as: 'carlos' });
    expectStatus(ownerDelete, 200, 'autor borra archivo');

    for (const fileId of extraFileIds) {
      const removed = await api('DELETE', `/api/files/${fileId}`, { as: 'laura' });
      expectStatus(removed, 200, `borrar archivo ${fileId}`);
      const meta = await api('GET', `/api/files/${fileId}`, { as: 'admin' });
      expectError(meta, 404, `metadatos tras borrar ${fileId}`, 'Not Found');
      const download = await api('GET', `/api/files/${fileId}/download`, { as: 'admin' });
      expectError(download, 404, `descarga tras borrar ${fileId}`, 'Not Found');
    }
    extraFileIds.length = 0;

    const missing = await api('DELETE', '/api/files/9999', { as: 'admin' });
    expectError(missing, 404, 'borrar archivo inexistente', 'Not Found');
  });

  await test('GET /api/patients/:patientId/files: listado anidado y permisos', async () => {
    const own = await api('GET', `/api/patients/${lifecycle.patientId}/files`, { as: 'laura' });
    expectList(own, 0, 'archivos anidados tras limpieza');
    const foreign = await api('GET', '/api/patients/3/files', { as: 'laura' });
    expectError(foreign, 403, 'archivos anidados paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/patients/9999/files', { as: 'admin' });
    expectError(missing, 404, 'archivos anidados paciente inexistente', 'Not Found');
    const invalidLimit = await api('GET', `/api/patients/${lifecycle.patientId}/files?limit=0`, {
      as: 'laura',
    });
    expectError(invalidLimit, 400, 'archivos anidados limit inválido', 'Bad Request');
  });

  await test('GET /api/files/patient/:patientId: alias de listado, búsqueda y permisos', async () => {
    const admin = await api('GET', '/api/files/patient/1', { as: 'admin' });
    expectList(admin, 1, 'archivos por paciente admin');
    assert(admin.json.data[0].filename, 'archivos por paciente admin: object_key visible');
    assertEqual(admin.json.limit, 50, 'archivos por paciente: límite por defecto');

    const laura = await api('GET', '/api/files/patient/1', { as: 'laura' });
    expectList(laura, 1, 'archivos por paciente laura');
    assert(!('filename' in laura.json.data[0]), 'archivos por paciente: sin object_key');

    const search = await api('GET', '/api/files/patient/1?search=informe', { as: 'laura' });
    expectList(search, 1, 'archivos por paciente: búsqueda');
    const noMatch = await api('GET', '/api/files/patient/1?search=inexistente', { as: 'laura' });
    expectList(noMatch, 0, 'archivos por paciente: búsqueda sin resultados');

    const foreign = await api('GET', '/api/files/patient/3', { as: 'laura' });
    expectError(foreign, 403, 'archivos por paciente ajeno', 'Forbidden');
    const missing = await api('GET', '/api/files/patient/9999', { as: 'admin' });
    expectError(missing, 404, 'archivos por paciente inexistente', 'Not Found');
    const invalidId = await api('GET', '/api/files/patient/abc', { as: 'admin' });
    expectError(invalidId, 400, 'archivos por paciente id inválido', 'Bad Request');
    const invalidLimit = await api('GET', '/api/files/patient/1?limit=0', { as: 'admin' });
    expectError(invalidLimit, 400, 'archivos por paciente limit inválido', 'Bad Request');
  });

  startSection('8. Notificaciones y recordatorios');

  await test('GET /api/notifications/recipients: cualquier autenticado y campos públicos', async () => {
    const response = await api('GET', '/api/notifications/recipients', { as: 'bruno' });
    expectStatus(response, 200, 'destinatarios');
    assert(Array.isArray(response.json), 'destinatarios: array');
    assertEqual(response.json.length, 6, 'destinatarios: total');
    assertEqual(response.json[0].role, 'therapist', 'destinatarios: orden por rol');
    assertEqual(response.json[response.json.length - 1].role, 'admin', 'destinatarios: admin al final');
    for (const recipient of response.json) {
      assertEqual(typeof recipient.id, 'number', 'destinatario: id');
      assertEqual(typeof recipient.full_name, 'string', 'destinatario: nombre');
      assert(!('email' in recipient), 'destinatario: sin email');
      assert(!('tutor_id' in recipient), 'destinatario: sin tutor');
    }
    const anon = await api('GET', '/api/notifications/recipients');
    expectError(anon, 401, 'destinatarios sin sesión', 'Unauthorized');
  });

  await test('GET /api/notifications: bandejas, filtros y validaciones', async () => {
    const expectations = [
      ['laura', 'received', 2],
      ['laura', 'sent', 2],
      ['laura', 'all', 4],
      ['carlos', 'received', 1],
      ['carlos', 'sent', 1],
      ['andrea', 'received', 1],
      ['bruno', 'received', 0],
      ['bruno', 'sent', 1],
    ];
    for (const [key, scope, total] of expectations) {
      const response = await api('GET', `/api/notifications?scope=${scope}`, { as: key });
      expectList(response, total, `notificaciones ${key} ${scope}`);
    }

    const unread = await api('GET', '/api/notifications?unreadOnly=true', { as: 'laura' });
    expectList(unread, 1, 'notificaciones no leídas');
    const type = await api('GET', '/api/notifications?type=note&scope=all', { as: 'laura' });
    expectList(type, 2, 'notificaciones por tipo');

    const invalidScope = await api('GET', '/api/notifications?scope=inbox', { as: 'laura' });
    expectError(invalidScope, 400, 'notificaciones scope inválido', 'Bad Request');
    const badLimit = await api('GET', '/api/notifications?limit=0', { as: 'laura' });
    expectError(badLimit, 400, 'notificaciones limit inválido', 'Bad Request');
    const anon = await api('GET', '/api/notifications');
    expectError(anon, 401, 'notificaciones sin sesión', 'Unauthorized');
  });

  await test('GET /api/notifications/:id: participantes, terceros y 404', async () => {
    const sender = await api('GET', '/api/notifications/1', { as: 'laura' });
    expectStatus(sender, 200, 'notificación vista por emisor');
    const recipient = await api('GET', '/api/notifications/1', { as: 'carlos' });
    expectStatus(recipient, 200, 'notificación vista por destinatario');
    const third = await api('GET', '/api/notifications/1', { as: 'andrea' });
    expectError(third, 404, 'notificación de tercero', 'Not Found');
    const admin = await api('GET', '/api/notifications/1', { as: 'admin' });
    expectError(admin, 404, 'notificación no participante admin', 'Not Found');
    const missing = await api('GET', '/api/notifications/9999', { as: 'laura' });
    expectError(missing, 404, 'notificación inexistente', 'Not Found');
    const invalid = await api('GET', '/api/notifications/abc', { as: 'laura' });
    expectError(invalid, 400, 'notificación id inválido', 'Bad Request');
  });

  let notificationId;
  let brunoNotificationId;
  let readNotificationId;

  await test('POST /api/notifications: emisor autenticado y validaciones', async () => {
    const created = await api('POST', '/api/notifications', {
      as: 'laura',
      body: {
        recipient_id: 3,
        title: 'Aviso Fase 13',
        message: '',
        remind_at: isoDaysFromNow(1),
      },
    });
    expectStatus(created, 201, 'crear notificación');
    assertEqual(created.json.sender_id, 2, 'notificación: emisor');
    assertEqual(created.json.message, null, 'notificación: mensaje vacío normalizado');
    notificationId = created.json.id;

    const brunoCreated = await api('POST', '/api/notifications', {
      as: 'bruno',
      body: { recipient_id: 2, title: 'Aviso de asistente sin tutor', remind_at: isoDaysFromNow(2) },
    });
    expectStatus(brunoCreated, 201, 'asistente sin tutor crea notificación');
    brunoNotificationId = brunoCreated.json.id;

    const invalidRecipient = await api('POST', '/api/notifications', {
      as: 'laura',
      body: { recipient_id: 9999, title: 'Nadie', remind_at: isoDaysFromNow(1) },
    });
    expectError(invalidRecipient, 400, 'notificación destinatario inválido', 'Bad Request');

    const missingFields = await api('POST', '/api/notifications', {
      as: 'laura',
      body: { recipient_id: 3 },
    });
    expectError(missingFields, 400, 'notificación sin campos obligatorios', 'Bad Request');

    const invalidDate = await api('POST', '/api/notifications', {
      as: 'laura',
      body: { recipient_id: 3, title: 'Fecha', remind_at: 'no-es-fecha' },
    });
    expectError(invalidDate, 400, 'notificación fecha inválida', 'Bad Request');
  });

  await test('PUT/PATCH /api/notifications/:id: emisor, destinatario y campos reservados', async () => {
    const senderEdit = await api('PUT', `/api/notifications/${notificationId}`, {
      as: 'laura',
      body: { title: 'Aviso editado' },
    });
    expectStatus(senderEdit, 200, 'emisor edita aviso');
    assertEqual(senderEdit.json.title, 'Aviso editado', 'aviso: título editado');

    const recipientContent = await api('PUT', `/api/notifications/${notificationId}`, {
      as: 'carlos',
      body: { title: 'Intento' },
    });
    expectError(recipientContent, 403, 'destinatario no edita contenido', 'Forbidden');

    const recipientRead = await api('PUT', `/api/notifications/${notificationId}`, {
      as: 'carlos',
      body: { is_read: true },
    });
    expectStatus(recipientRead, 200, 'destinatario marca leída por PUT');
    assertEqual(recipientRead.json.is_read, 1, 'aviso: is_read');

    const senderRead = await api('PUT', `/api/notifications/${notificationId}`, {
      as: 'laura',
      body: { is_read: true },
    });
    expectError(senderRead, 403, 'emisor no marca leída', 'Forbidden');

    const empty = await api('PUT', `/api/notifications/${notificationId}`, { as: 'laura', body: {} });
    expectError(empty, 400, 'editar aviso vacío', 'Bad Request');

    const third = await api('PUT', `/api/notifications/${notificationId}`, {
      as: 'andrea',
      body: { title: 'Tercero' },
    });
    expectError(third, 404, 'tercero edita aviso', 'Not Found');
  });

  await test('PATCH /api/notifications/:id/read: destinatario, idempotencia y emisor 403', async () => {
    const created = await api('POST', '/api/notifications', {
      as: 'laura',
      body: { recipient_id: 3, title: 'Para marcar leída', remind_at: isoDaysFromNow(3) },
    });
    expectStatus(created, 201, 'crear aviso para lectura');
    readNotificationId = created.json.id;

    const read = await api('PATCH', `/api/notifications/${readNotificationId}/read`, { as: 'carlos' });
    expectStatus(read, 200, 'destinatario marca leída');
    assertEqual(read.json.is_read, 1, 'aviso: leída');
    assert(read.json.read_at, 'aviso: read_at');

    const again = await api('PATCH', `/api/notifications/${readNotificationId}/read`, { as: 'carlos' });
    expectStatus(again, 200, 'marcar leída es idempotente');

    const sender = await api('PATCH', `/api/notifications/${readNotificationId}/read`, { as: 'laura' });
    expectError(sender, 403, 'emisor no marca leída por PATCH', 'Forbidden');

    const third = await api('PATCH', `/api/notifications/${readNotificationId}/read`, { as: 'andrea' });
    expectError(third, 404, 'tercero marca leída', 'Not Found');
  });

  await test('DELETE /api/notifications/:id: participantes, terceros y 404', async () => {
    const recipientDelete = await api('DELETE', `/api/notifications/${readNotificationId}`, { as: 'carlos' });
    expectStatus(recipientDelete, 200, 'destinatario borra aviso');

    const senderDelete = await api('DELETE', `/api/notifications/${brunoNotificationId}`, { as: 'bruno' });
    expectStatus(senderDelete, 200, 'emisor borra aviso');

    const third = await api('DELETE', `/api/notifications/${notificationId}`, { as: 'andrea' });
    expectError(third, 404, 'tercero borra aviso', 'Not Found');

    const removed = await api('DELETE', `/api/notifications/${notificationId}`, { as: 'laura' });
    expectStatus(removed, 200, 'emisor borra aviso restante');

    const missing = await api('DELETE', '/api/notifications/9999', { as: 'laura' });
    expectError(missing, 404, 'borrar aviso inexistente', 'Not Found');
  });

  startSection('9. Dashboard');

  await test('GET /api/dashboard/stats: cifras por rol, zona horaria y 403', async () => {
    const patientRows = {};
    const sessionTotals = {};
    const recentCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    for (const key of ['admin', 'laura', 'carlos', 'marta', 'andrea']) {
      const patients = await api('GET', '/api/patients?limit=200', { as: key });
      expectStatus(patients, 200, `dashboard ${key}: pacientes visibles`);
      patientRows[key] = patients.json.data;
      const sessions = await api('GET', '/api/sessions?limit=100', { as: key });
      expectStatus(sessions, 200, `dashboard ${key}: sesiones visibles`);
      sessionTotals[key] = sessions.json.total;

      const response = await api('GET', '/api/dashboard/stats', { as: key });
      expectStatus(response, 200, `dashboard ${key}`);
      assertEqual(
        response.json.totalPatients,
        patients.json.total,
        `dashboard ${key}: pacientes`,
      );
      assertEqual(
        response.json.totalSessions,
        sessionTotals[key],
        `dashboard ${key}: sesiones`,
      );
      const expectedRecent = patientRows[key].filter(
        (patient) => patient.created_at >= recentCutoff,
      ).length;
      assertEqual(response.json.recentPatients, expectedRecent, `dashboard ${key}: recientes`);
      assert(typeof response.json.todayAppointments === 'number', `dashboard ${key}: citas de hoy`);
      assert(typeof response.json.pendingAppointments === 'number', `dashboard ${key}: citas pendientes`);
      assert(
        response.json.recentPatients >= 0 && response.json.recentPatients <= response.json.totalPatients,
        `dashboard ${key}: recientes dentro del total`,
      );
    }

    const bruno = await api('GET', '/api/dashboard/stats', { as: 'bruno' });
    expectError(bruno, 403, 'dashboard asistente sin tutor', 'Forbidden');
    const anon = await api('GET', '/api/dashboard/stats');
    expectError(anon, 401, 'dashboard sin sesión', 'Unauthorized');
  });

  await test('GET /api/dashboard/today-appointments: coincide con filtro de citas y está ordenado', async () => {
    const today = clinicToday();
    for (const key of ['admin', 'laura', 'carlos', 'marta', 'andrea']) {
      const stats = await api('GET', '/api/dashboard/stats', { as: key });
      expectStatus(stats, 200, `dashboard ${key}`);
      const filtered = await api(
        'GET',
        `/api/appointments?startDate=${today}&endDate=${today}&limit=200`,
        { as: key },
      );
      expectStatus(filtered, 200, `citas de hoy ${key}`);
      assertEqual(
        stats.json.todayAppointments,
        filtered.json.total,
        `dashboard ${key}: hoy coincide con citas`,
      );

      const todayAppointments = await api('GET', '/api/dashboard/today-appointments', { as: key });
      expectStatus(todayAppointments, 200, `today-appointments ${key}`);
      assert(Array.isArray(todayAppointments.json.appointments), `today ${key}: array`);
      assertEqual(
        todayAppointments.json.appointments.length,
        stats.json.todayAppointments,
        `today ${key}: longitud`,
      );
      const ids = todayAppointments.json.appointments.map((appointment) => appointment.id);
      const sorted = [...ids].sort((left, right) => left - right);
      assertEqual(
        todayAppointments.json.appointments
          .map((appointment) => appointment.start_datetime)
          .join('|'),
        todayAppointments.json.appointments
          .slice()
          .sort((left, right) => left.start_datetime.localeCompare(right.start_datetime))
          .map((appointment) => appointment.start_datetime)
          .join('|'),
        `today ${key}: orden cronológico`,
      );
      for (const appointment of todayAppointments.json.appointments) {
        assert(typeof appointment.patient_name === 'string', `today ${key}: patient_name`);
      }
      void sorted;
    }

    const bruno = await api('GET', '/api/dashboard/today-appointments', { as: 'bruno' });
    expectError(bruno, 403, 'today asistente sin tutor', 'Forbidden');
  });

  startSection('10. Seguridad transversal y cuerpo común');

  await test('cabeceras comunes en salud, error y descarga', async () => {
    const health = await api('GET', '/api/health');
    expectCommonHeaders(health, 'salud');
    const error = await api('GET', '/api/patients/9999', { as: 'admin' });
    expectCommonHeaders(error, 'error');
    const login = await api('POST', '/api/auth/login', {
      body: { email: 'laura@allport.test', password: TEST_PASSWORD },
    });
    expectCommonHeaders(login, 'login');
  });

  await test('las respuestas no exponen hashes, tokens ni trazas', async () => {
    const me = await api('GET', '/api/auth/me', { as: 'laura' });
    const users = await api('GET', '/api/users', { as: 'admin' });
    const patient = await api('GET', '/api/patients/1', { as: 'laura' });
    for (const [label, response] of [['me', me], ['users', users], ['patient', patient]]) {
      assertNotIncludes(response.text, 'password_hash', `${label}: sin hash`);
      assertNotIncludes(response.text, 'allport_session', `${label}: sin cookie`);
      assertNotIncludes(response.text, 'stack', `${label}: sin traza`);
      assertNotIncludes(response.text, 'SELECT ', `${label}: sin SQL`);
    }
  });

  await test('CORS por defecto no emite Access-Control-Allow-Origin', async () => {
    const response = await api('GET', '/api/health', { headers: { Origin: 'https://evil.test' } });
    expectStatus(response, 200, 'health con Origin');
    assertEqual(response.headers.get('access-control-allow-origin'), null, 'CORS: sin allow-origin');
  });

  await test('JSON malformado, Content-Type incorrecto y cuerpo excesivo', async () => {
    const malformed = await api('POST', '/api/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":',
    });
    expectError(malformed, 400, 'JSON malformado', 'Bad Request');
    assertIncludes(JSON.stringify(malformed.json.details), 'body', 'JSON malformado: detalle');

    const wrongType = await api('POST', '/api/auth/login', {
      headers: { 'Content-Type': 'text/plain' },
      body: '{"email":"laura@allport.test","password":"x"}',
    });
    expectError(wrongType, 415, 'Content-Type incorrecto', 'Unsupported Media Type');

    const oversized = await api('POST', '/api/auth/login', {
      headers: { 'Content-Type': 'application/json' },
      body: `{"email":"laura@allport.test","password":"${'x'.repeat(1_048_600)}"}`,
    });
    expectError(oversized, 413, 'cuerpo JSON excesivo', 'Payload Too Large');
  });

  // Limpieza de recursos creados por la suite.
  if (lifecycle.patientId) {
    await api('DELETE', `/api/patients/${lifecycle.patientId}`, { as: 'admin' });
    const removed = await api('DELETE', `/api/patients/${lifecycle.patientId}?permanent=true`, { as: 'admin' });
    if (removed.status !== 200) {
      state.results.push({
        section: 'Limpieza',
        name: 'borrar paciente lifecycle',
        ok: false,
        error: new Error(`estado ${removed.status}: ${removed.text.slice(0, 200)}`),
      });
      console.log(`  ✗ borrar paciente lifecycle (${removed.status})`);
    }
  }
  for (const patientId of extraPatientIds) {
    await api('DELETE', `/api/patients/${patientId}`, { as: 'admin' });
    const removed = await api('DELETE', `/api/patients/${patientId}?permanent=true`, { as: 'admin' });
    if (removed.status !== 200) {
      state.results.push({
        section: 'Limpieza',
        name: `borrar paciente ${patientId}`,
        ok: false,
        error: new Error(`estado ${removed.status}`),
      });
    }
  }
  for (const userId of extraUserIds) {
    const removed = await api('DELETE', `/api/users/${userId}`, { as: 'admin' });
    if (removed.status !== 200) {
      state.results.push({
        section: 'Limpieza',
        name: `borrar usuario ${userId}`,
        ok: false,
        error: new Error(`estado ${removed.status}`),
      });
    }
  }
}

// ── Verificación final de D1 ────────────────────────────────────────────────

function verifyDatabaseAfterSuite() {
  startSection('11. Verificación final de D1');
  const counts = seedCounts();
  const expected = {
    users: 6,
    patients: 6,
    shares: 2,
    transfers: 3,
    sessions: 7,
    appointments: 7,
    quick_notes: 6,
    patient_files: 3,
    notifications: 5,
    cleanup_queue: 0,
  };

  test('integridad referencial y esquema después de la suite', async () => {
    assertRecentMigrationTables('D1 final');
    const foreignKeys = queryD1({
      database,
      local: true,
      persistTo,
      sql: 'PRAGMA foreign_key_check;',
    });
    assertEqual(foreignKeys.length, 0, 'D1 final: foreign_key_check');
  });

  test('los datos sintéticos vuelven a los conteos iniciales', async () => {
    for (const [key, value] of Object.entries(expected)) {
      assertEqual(counts[key], value, `D1 final: ${key}`);
    }
  });
}

// ── Main ────────────────────────────────────────────────────────────────────

let server;

try {
  prepareLocalState();
  server = startServer();
  await waitForHealth(server);
  await runSuite();
  stopServer(server);
  server = null;
  verifyDatabaseAfterSuite();
} catch (error) {
  console.error(`\nError fatal: ${error instanceof Error ? error.stack : String(error)}`);
  if (server) {
    console.error(`\nSalida del servidor:\n${server.getOutput().slice(-4000)}`);
  }
  process.exitCode = 1;
} finally {
  stopServer(server);
  if (!keepState) rmSync(persistTo, { recursive: true, force: true });
}

const passed = state.results.filter((result) => result.ok).length;
const failed = state.results.filter((result) => !result.ok);
console.log(`\n${'─'.repeat(60)}`);
console.log(`Comprobaciones: ${passed} correctas, ${failed.length} fallidas.`);
if (failed.length > 0) {
  console.log('\nFallos:');
  for (const failure of failed) {
    console.log(`  - [${failure.section}] ${failure.name}`);
  }
  process.exitCode = 1;
}
if (!keepState) console.log('Estado local temporal eliminado.');
