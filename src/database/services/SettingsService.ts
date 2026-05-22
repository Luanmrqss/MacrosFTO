import { db } from '../client';
import * as schema from '../schema';
import { eq } from 'drizzle-orm';

export const SettingsService = {
  getSetting: async (key: string) => {
    const result = await db.query.userSettings.findFirst({
      where: eq(schema.userSettings.key, key)
    });
    return result?.value;
  },

  setSetting: async (key: string, value: string) => {
    const existing = await db.query.userSettings.findFirst({
      where: eq(schema.userSettings.key, key)
    });

    if (existing) {
      await db.update(schema.userSettings).set({ value }).where(eq(schema.userSettings.key, key));
    } else {
      await db.insert(schema.userSettings).values({ key, value });
    }
  },

  getWeightHistory: async () => {
    return await db.query.weightHistory.findMany({
      orderBy: (history, { asc }) => [asc(history.date)]
    });
  },

  addWeightEntry: async (date: string, weightKg: number) => {
    const existing = await db.query.weightHistory.findFirst({
      where: eq(schema.weightHistory.date, date)
    });

    if (existing) {
      await db.update(schema.weightHistory).set({ weightKg }).where(eq(schema.weightHistory.date, date));
    } else {
      await db.insert(schema.weightHistory).values({ date, weightKg });
    }
  }
};
