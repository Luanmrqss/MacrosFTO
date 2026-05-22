import { db } from '../client';
import * as schema from '../schema';
import { eq, and, sql } from 'drizzle-orm';

export const DiaryService = {
  getDailyLog: async (date: string) => {
    return await db.query.diaryLogs.findFirst({
      where: eq(schema.diaryLogs.date, date),
      with: {
        eatenFoods: true,
        exercises: true,
      }
    });
  },

  getEatenFoods: async (date: string) => {
    return await db.query.diaryEatenFoods.findMany({
      where: eq(schema.diaryEatenFoods.diaryDate, date),
    });
  },

  getExercises: async (date: string) => {
    return await db.query.diaryExercises.findMany({
      where: eq(schema.diaryExercises.diaryDate, date),
    });
  },

  upsertDailyLog: async (date: string, data: Partial<typeof schema.diaryLogs.$inferInsert>) => {
    const existing = await db.query.diaryLogs.findFirst({
      where: eq(schema.diaryLogs.date, date),
    });

    if (existing) {
      await db.update(schema.diaryLogs)
        .set(data)
        .where(eq(schema.diaryLogs.date, date));
    } else {
      await db.insert(schema.diaryLogs).values({
        date,
        targetCalories: data.targetCalories || 2000,
        targetProtein: data.targetProtein || 150,
        targetCarbs: data.targetCarbs || 200,
        targetFat: data.targetFat || 65,
        targetWater: data.targetWater || 2500,
        waterIntake: data.waterIntake || 0,
      });
    }
  },

  addEatenFood: async (food: typeof schema.diaryEatenFoods.$inferInsert) => {
    await db.insert(schema.diaryEatenFoods).values(food);
  },

  removeEatenFood: async (id: string) => {
    await db.delete(schema.diaryEatenFoods).where(eq(schema.diaryEatenFoods.id, id));
  },

  updateEatenFoodAmount: async (id: string, amountGrams: number) => {
    await db.update(schema.diaryEatenFoods)
      .set({ amountGrams })
      .where(eq(schema.diaryEatenFoods.id, id));
  },

  addExercise: async (exercise: typeof schema.diaryExercises.$inferInsert) => {
    await db.insert(schema.diaryExercises).values(exercise);
  },

  removeExercise: async (id: string) => {
    await db.delete(schema.diaryExercises).where(eq(schema.diaryExercises.id, id));
  },

  updateWaterIntake: async (date: string, waterIntake: number) => {
    await db.update(schema.diaryLogs)
      .set({ waterIntake })
      .where(eq(schema.diaryLogs.date, date));
  },

  getWaterIntake: async (date: string) => {
    const log = await db.query.diaryLogs.findFirst({
      where: eq(schema.diaryLogs.date, date),
      columns: {
        waterIntake: true,
      }
    });
    return log?.waterIntake || 0;
  }
};
