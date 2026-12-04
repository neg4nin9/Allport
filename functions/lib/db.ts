/**
 * Acceso parametrizado a D1.
 *
 * Todas las consultas de la API deben pasar por este módulo para que:
 *   - los valores se enlacen con `bind` y nunca se interpolen en el SQL;
 *   - las lecturas, escrituras y operaciones agrupadas tengan la misma forma;
 *   - el día que se añada instrumentación o auditoría haya un único punto.
 *
 * `batch` usa la transacción implícita de D1: si una sentencia falla, D1 no
 * confirma ninguna de las anteriores. Se usa para compartir/transferir
 * pacientes y para cualquier cambio que deba ser atómico.
 */

export type SqlValue = string | number | null;

export interface SqlStatement {
  sql: string;
  params?: readonly SqlValue[];
}

export interface Database {
  readonly raw: D1Database;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  run(sql: string, params?: readonly SqlValue[]): Promise<D1Result>;
  batch(statements: readonly SqlStatement[]): Promise<D1Result[]>;
  /** Alias explicativo de `batch` para cambios que deben ser atómicos. */
  transaction(statements: readonly SqlStatement[]): Promise<D1Result[]>;
}

function bind(statement: D1PreparedStatement, params: readonly SqlValue[] = []): D1PreparedStatement {
  return params.length > 0 ? statement.bind(...params) : statement;
}

export function createDatabase(database: D1Database): Database {
  const prepare = (sql: string, params: readonly SqlValue[] = []) =>
    bind(database.prepare(sql), params);

  const db: Database = {
    raw: database,

    async first<T>(sql: string, params: readonly SqlValue[] = []) {
      return prepare(sql, params).first<T>();
    },

    async all<T>(sql: string, params: readonly SqlValue[] = []) {
      const result = await prepare(sql, params).all<T>();
      return result.results;
    },

    async run(sql: string, params: readonly SqlValue[] = []) {
      return prepare(sql, params).run();
    },

    async batch(statements: readonly SqlStatement[]) {
      if (statements.length === 0) return [];
      return database.batch(statements.map(({ sql, params }) => prepare(sql, params)));
    },

    async transaction(statements: readonly SqlStatement[]) {
      return db.batch(statements);
    },
  };

  return db;
}

export function getDatabase(env: Pick<Env, 'DB'>): Database {
  if (!env.DB || typeof env.DB.prepare !== 'function') {
    throw new Error('El binding D1 (DB) no está disponible.');
  }
  return createDatabase(env.DB);
}
