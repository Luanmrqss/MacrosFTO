import * as SQLite from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import * as schema from './schema';

const expoDb = SQLite.openDatabaseSync('macrosfto.db');

// Ensure fasting_logs table exists
expoDb.execSync(`
  CREATE TABLE IF NOT EXISTS fasting_logs (
    id TEXT PRIMARY KEY,
    protocol TEXT NOT NULL,
    target_hours REAL NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT,
    status TEXT NOT NULL,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

export const db = drizzle(expoDb, { schema });

export const useAppMigrations = () => {
  return useMigrations(db, migrations);
};

