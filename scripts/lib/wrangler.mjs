import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const wranglerCli = resolve(projectRoot, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

function wranglerArgs(args) {
  return [wranglerCli, ...args];
}

export function runWrangler(args, { capture = false } = {}) {
  return execFileSync(process.execPath, wranglerArgs(args), {
    cwd: projectRoot,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });
}

function parseJsonOutput(output) {
  const start = output.indexOf('[');
  const end = output.lastIndexOf(']');
  if (start === -1 || end === -1 || end < start) {
    throw new Error('No se pudo interpretar la salida JSON de Wrangler.');
  }
  return JSON.parse(output.slice(start, end + 1));
}

/**
 * Ejecuta una consulta y devuelve las filas del primer resultado.
 * Wrangler devuelve un array de resultados por sentencia.
 */
export function queryD1({ database, sql, local = true, envName, persistTo }) {
  const args = ['d1', 'execute', database];
  if (envName) args.push('--env', envName);
  args.push(local ? '--local' : '--remote', '--json', '--command', sql);
  if (persistTo) args.push('--persist-to', persistTo);

  const output = runWrangler(args, { capture: true });
  const parsed = parseJsonOutput(output);
  return parsed[0]?.results ?? [];
}

export function executeD1File({ database, file, local = true, envName, persistTo }) {
  const args = ['d1', 'execute', database];
  if (envName) args.push('--env', envName);
  args.push(local ? '--local' : '--remote', '--file', file);
  if (persistTo) args.push('--persist-to', persistTo);
  runWrangler(args);
}

export function applyMigrations({ database, local = true, envName, persistTo }) {
  const args = ['d1', 'migrations', 'apply', database];
  if (envName) args.push('--env', envName);
  args.push(local ? '--local' : '--remote');
  if (persistTo) args.push('--persist-to', persistTo);
  runWrangler(args);
}
