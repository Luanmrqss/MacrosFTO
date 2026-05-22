import * as SQLite from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import * as schema from './schema';

const expoDb = SQLite.openDatabaseSync('macrosfto.db');

export const db = drizzle(expoDb, { schema });

export const useAppMigrations = () => {
  return useMigrations(db, migrations);
};
