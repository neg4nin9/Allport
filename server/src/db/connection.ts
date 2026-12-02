import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const dbPathEnv = process.env.DATABASE_PATH || './data/allport.db';
const resolvedDbPath = path.isAbsolute(dbPathEnv)
  ? dbPathEnv
  : path.resolve(process.cwd(), dbPathEnv);

const dbDir = path.dirname(resolvedDbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const db: Database.Database = new Database(resolvedDbPath);

// Enable WAL mode for high concurrency and performance
db.pragma('journal_mode = WAL');
// Enforce relational foreign key constraints
db.pragma('foreign_keys = ON');

export const getDb = (): Database.Database => db;

export const closeDb = (): void => {
  if (db && db.open) {
    db.close();
  }
};

export default db;
