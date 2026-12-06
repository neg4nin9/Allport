#!/usr/bin/env node
/**
 * Pruebas de fallos parciales R2/D1 (Fase 13).
 *
 * Los recorridos HTTP no permiten provocar de forma fiable un fallo de R2 o de
 * D1 en el momento exacto. Este script compila `functions/lib/files.ts` con
 * esbuild y ejecuta sus funciones de almacenamiento/borrado con dobles de
 * prueba para cubrir las ramas de consistencia del contrato §9.11:
 *
 *   - R2 falla al guardar → 503 y D1 no se toca;
 *   - D1 falla tras guardar en R2 → se elimina el objeto huérfano;
 *   - D1 y la limpieza de R2 fallan → la clave entra en `file_cleanup_queue`;
 *   - D1 no devuelve la fila recién creada → se elimina el objeto huérfano;
 *   - R2 falla al borrar → 503 y la fila D1 se conserva.
 *
 * Uso:
 *   npm run test:files
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { projectRoot } from './lib/wrangler.mjs';

const results = [];

function check(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`  ✗ ${name}`);
    console.log(`      ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function checkAsync(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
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

async function expectApiError(promise, status, label) {
  try {
    await promise;
  } catch (error) {
    assertEqual(error?.status, status, `${label}: estado`);
    assertEqual(error?.error, 'Service Unavailable', `${label}: etiqueta`);
    return error;
  }
  throw new Error(`${label}: se esperaba un ApiError ${status}`);
}

function makeFile() {
  return new File(['hola fase 13'], 'nota.txt', { type: 'text/plain' });
}

function makeActor() {
  return { id: 2, role: 'therapist', full_name: 'Laura Méndez' };
}

/**
 * Doble de `Database`. Solo se implementan `run` y `first`, que son las
 * operaciones usadas por el flujo de archivos.
 */
function makeDb(options = {}) {
  const {
    failInsert = false,
    failQueue = false,
    returnRow = true,
    failDelete = false,
  } = options;
  const calls = { run: [], first: [] };

  const row = {
    id: 42,
    patient_id: 1,
    object_key: 'patients/1/00000000-0000-4000-8000-000000000000',
    original_name: 'nota.txt',
    mime_type: 'text/plain',
    size: 12,
    uploaded_by_id: 2,
    created_at: '2026-12-05T10:00:00.000Z',
    updated_at: '2026-12-05T10:00:00.000Z',
  };

  return {
    calls,
    async run(sql, params = []) {
      calls.run.push({ sql, params });
      if (sql.includes('INSERT INTO patient_files')) {
        if (failInsert) throw new Error('D1 insert failure');
        return { meta: { last_row_id: row.id } };
      }
      if (sql.includes('file_cleanup_queue')) {
        if (failQueue) throw new Error('D1 queue failure');
        return { meta: {} };
      }
      if (sql.includes('DELETE FROM patient_files')) {
        if (failDelete) throw new Error('D1 delete failure');
        return { meta: {} };
      }
      return { meta: {} };
    },
    async first(sql, params = []) {
      calls.first.push({ sql, params });
      if (sql.includes('FROM patient_files')) return returnRow ? row : null;
      return null;
    },
    async all() {
      return [];
    },
  };
}

function makeEnv(options = {}) {
  const { failPut = false, failDelete = false } = options;
  const calls = { put: [], delete: [] };
  return {
    calls,
    FILES: {
      async put(key, value, putOptions) {
        calls.put.push({ key, value, putOptions });
        if (failPut) throw new Error('R2 put failure');
      },
      async delete(key) {
        calls.delete.push(key);
        if (failDelete) throw new Error('R2 delete failure');
      },
    },
  };
}

async function main() {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), 'allport-files-'));
  const outfile = join(temporaryDirectory, 'files.mjs');

  try {
    await build({
      entryPoints: [join(projectRoot, 'functions', 'lib', 'files.ts')],
      outfile,
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
      logLevel: 'silent',
    });

    const files = await import(pathToFileURL(outfile).href);
    const {
      storePatientFile,
      deletePatientFile,
      objectKeyFor,
      validateUpload,
    } = files;

    console.log('\nFallos parciales R2/D1');

    await checkAsync('R2 falla al guardar: 503, D1 intacto y sin cola', async () => {
      const db = makeDb();
      const env = makeEnv({ failPut: true });
      await expectApiError(
        storePatientFile(db, env, makeActor(), 1, makeFile()),
        503,
        'put fallido',
      );
      assertEqual(env.calls.put.length, 1, 'put intentado');
      assertEqual(db.calls.run.length, 0, 'D1 no se toca');
    });

    await checkAsync('D1 falla tras guardar en R2: se borra el huérfano', async () => {
      const db = makeDb({ failInsert: true });
      const env = makeEnv();
      await expectApiError(
        storePatientFile(db, env, makeActor(), 1, makeFile()),
        503,
        'insert fallido',
      );
      assertEqual(env.calls.put.length, 1, 'put realizado');
      assertEqual(env.calls.delete.length, 1, 'objeto huérfano eliminado');
      assertEqual(env.calls.delete[0], env.calls.put[0].key, 'se borra la misma clave');
      assert(
        !db.calls.run.some((call) => call.sql.includes('file_cleanup_queue')),
        'no se encola si R2 se limpió',
      );
    });

    await checkAsync('D1 y limpieza R2 fallan: la clave se encola', async () => {
      const db = makeDb({ failInsert: true });
      const env = makeEnv({ failDelete: true });
      await expectApiError(
        storePatientFile(db, env, makeActor(), 1, makeFile()),
        503,
        'insert y delete fallidos',
      );
      const queue = db.calls.run.find((call) => call.sql.includes('file_cleanup_queue'));
      assert(queue, 'se intenta registrar en la cola');
      assertEqual(queue.params[0], env.calls.put[0].key, 'clave encolada');
      assert(queue.sql.includes("'d1_insert_failed'"), 'motivo de la cola');
    });

    await checkAsync('D1 no devuelve la fila: se borra el huérfano', async () => {
      const db = makeDb({ returnRow: false });
      const env = makeEnv();
      await expectApiError(
        storePatientFile(db, env, makeActor(), 1, makeFile()),
        503,
        'fila ausente',
      );
      assertEqual(env.calls.delete.length, 1, 'objeto huérfano eliminado');
    });

    await checkAsync('R2 y D1 correctos: devuelve la fila con la clave generada', async () => {
      const db = makeDb();
      const env = makeEnv();
      const row = await storePatientFile(db, env, makeActor(), 7, makeFile());
      assertEqual(row.id, 42, 'fila devuelta');
      assertEqual(env.calls.put.length, 1, 'put realizado');
      assertEqual(env.calls.delete.length, 0, 'sin borrados');
      const key = env.calls.put[0].key;
      assert(/^patients\/7\/[0-9a-f-]{36}$/.test(key), 'clave R2 por paciente');
      assertEqual(db.calls.run[0].params[1], key, 'D1 guarda la misma clave');
    });

    await checkAsync('R2 falla al borrar: 503 y la fila D1 se conserva', async () => {
      const db = makeDb();
      const env = makeEnv({ failDelete: true });
      const file = {
        id: 42,
        object_key: 'patients/1/00000000-0000-4000-8000-000000000000',
      };
      await expectApiError(deletePatientFile(db, env, file), 503, 'delete R2 fallido');
      assert(
        !db.calls.run.some((call) => call.sql.includes('DELETE FROM patient_files')),
        'D1 no se modifica',
      );
    });

    await checkAsync('R2 borra y después D1 elimina los metadatos', async () => {
      const db = makeDb();
      const env = makeEnv();
      const file = {
        id: 42,
        object_key: 'patients/1/00000000-0000-4000-8000-000000000000',
      };
      await deletePatientFile(db, env, file);
      assertEqual(env.calls.delete[0], file.object_key, 'R2 eliminado primero');
      const remove = db.calls.run.find((call) => call.sql.includes('DELETE FROM patient_files'));
      assert(remove, 'D1 elimina la fila después');
      assertEqual(remove.params[0], 42, 'se borra el id correcto');
    });

    check('validateUpload rechaza extensiones y MIME discordantes', () => {
      for (const [name, type] of [
        ['malware.exe', 'application/octet-stream'],
        ['documento.txt', 'application/pdf'],
        ['informe.pdf', 'text/plain'],
      ]) {
        let rejected = false;
        try {
          validateUpload(new File(['x'], name, { type }));
        } catch (error) {
          rejected = error?.status === 415;
        }
        assert(rejected, `${name} (${type}) debe rechazarse con 415`);
      }
      const accepted = validateUpload(new File(['x'], 'informe.pdf', { type: 'application/pdf' }));
      assertEqual(accepted.mimeType, 'application/pdf', 'PDF aceptado');
    });

    check('objectKeyFor usa patients/{id}/{uuid} sin extensión', () => {
      const key = objectKeyFor(12);
      assert(/^patients\/12\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(key), `clave inesperada: ${key}`);
    });
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\nComprobaciones de fallos R2/D1: ${results.length - failed.length} correctas, ${failed.length} fallidas.`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Error fatal: ${error instanceof Error ? error.stack : String(error)}`);
  process.exitCode = 1;
});
