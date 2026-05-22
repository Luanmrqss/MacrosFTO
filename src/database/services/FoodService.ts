import { db } from '../client';
import * as schema from '../schema';
import { eq } from 'drizzle-orm';

export const FoodService = {
  getAllCustomFoods: async () => {
    return await db.select().from(schema.customFoods);
  },

  addCustomFood: async (food: typeof schema.customFoods.$inferInsert) => {
    await db.insert(schema.customFoods).values(food);
  },

  updateCustomFood: async (id: string, food: Partial<typeof schema.customFoods.$inferInsert>) => {
    await db.update(schema.customFoods).set(food).where(eq(schema.customFoods.id, id));
  },

  deleteCustomFood: async (id: string) => {
    await db.delete(schema.customFoods).where(eq(schema.customFoods.id, id));
  }
};
