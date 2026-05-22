import { db } from '../client';
import * as schema from '../schema';
import { eq, sql } from 'drizzle-orm';

export const MealService = {
  getAllCustomMeals: async () => {
    return await db.query.customMeals.findMany({
      with: {
        ingredients: {
          with: {
            food: true
          }
        }
      }
    });
  },

  addCustomMeal: async (name: string, id: string, ingredients: { id: string, foodId: string, amountGrams: number }[]) => {
    await db.transaction(async (tx) => {
      await tx.insert(schema.customMeals).values({ id, name });
      if (ingredients.length > 0) {
        await tx.insert(schema.customMealIngredients).values(
          ingredients.map(ing => ({
            id: ing.id,
            customMealId: id,
            foodId: ing.foodId,
            amountGrams: ing.amountGrams
          }))
        );
      }
    });
  },

  updateCustomMeal: async (id: string, name: string, ingredients: { id: string, foodId: string, amountGrams: number }[]) => {
    await db.transaction(async (tx) => {
      await tx.update(schema.customMeals).set({ name }).where(eq(schema.customMeals.id, id));
      await tx.delete(schema.customMealIngredients).where(eq(schema.customMealIngredients.customMealId, id));
      if (ingredients.length > 0) {
        await tx.insert(schema.customMealIngredients).values(
          ingredients.map(ing => ({
            id: ing.id,
            customMealId: id,
            foodId: ing.foodId,
            amountGrams: ing.amountGrams
          }))
        );
      }
    });
  },

  deleteCustomMeal: async (id: string) => {
    await db.delete(schema.customMeals).where(eq(schema.customMeals.id, id));
  },

  getAllCategories: async () => {
    return await db.query.mealCategories.findMany({
      where: eq(schema.mealCategories.isActive, 1),
      orderBy: (categories, { asc }) => [asc(categories.displayOrder)]
    });
  },

  upsertCategory: async (category: typeof schema.mealCategories.$inferInsert) => {
    const existing = await db.query.mealCategories.findFirst({
      where: eq(schema.mealCategories.id, category.id)
    });

    if (existing) {
      await db.update(schema.mealCategories).set({ ...category, isActive: 1 }).where(eq(schema.mealCategories.id, category.id));
    } else {
      await db.insert(schema.mealCategories).values({ ...category, isActive: 1 });
    }
  },

  deleteCategory: async (id: string) => {
    await db.update(schema.mealCategories).set({ isActive: 0 }).where(eq(schema.mealCategories.id, id));
  },

  cleanupDuplicateIngredients: async () => {
    // This removes duplicates based on (mealId, foodId, amount) keeping only one entry
    // It's a safety measure against migration issues
    try {
      await db.run(sql`
        DELETE FROM custom_meal_ingredients 
        WHERE id NOT IN (
          SELECT MIN(id) 
          FROM custom_meal_ingredients 
          GROUP BY custom_meal_id, food_id, amount_grams
        )
      `);
      console.log("Database: Ingredient duplicates cleaned up.");
    } catch (e) {
      console.error("Database: Failed to cleanup duplicates", e);
    }
  }
};
