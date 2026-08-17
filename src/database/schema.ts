import { sqliteTable, text, real, integer, primaryKey, index } from 'drizzle-orm/sqlite-core';
import { sql, relations } from 'drizzle-orm';

// 2.1. Configurações Globais e Perfil
export const userSettings = sqliteTable('user_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').unique().notNull(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`),
});

// 2.2. Alimentos Customizados
export const customFoods = sqliteTable('custom_foods', {
  id: text('id').primaryKey(), // UUID generated in App
  name: text('name').notNull(),
  calories: real('calories').notNull(),
  protein: real('protein').notNull(),
  carbs: real('carbs').notNull(),
  fat: real('fat').notNull(),
  servingSize: real('serving_size'),
  servingUnit: text('serving_unit').default('g'),
  imageUrl: text('image_url'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index('idx_custom_foods_name').on(table.name),
]);

// 2.3. Refeições Customizadas / Receitas
export const customMeals = sqliteTable('custom_meals', {
  id: text('id').primaryKey(), // UUID
  name: text('name').notNull(),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const customMealIngredients = sqliteTable('custom_meal_ingredients', {
  id: text('id').primaryKey(),
  customMealId: text('custom_meal_id').notNull().references(() => customMeals.id, { onDelete: 'cascade' }),
  foodId: text('food_id').notNull().references(() => customFoods.id, { onDelete: 'restrict' }),
  amountGrams: real('amount_grams').notNull(),
});

// 2.4. Categorias de Refeição
export const mealCategories = sqliteTable('meal_categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  color: text('color').notNull(),
  icon: text('icon').notNull(),
  displayOrder: integer('display_order').notNull(),
  isActive: integer('is_active').default(1),
});

// 2.5. Diário Diário
export const diaryLogs = sqliteTable('diary_logs', {
  date: text('date').primaryKey(), // 'YYYY-MM-DD'
  waterIntake: integer('water_intake').default(0),
  targetCalories: real('target_calories').notNull(),
  targetProtein: real('target_protein').notNull(),
  targetCarbs: real('target_carbs').notNull(),
  targetFat: real('target_fat').notNull(),
  targetWater: integer('target_water').notNull(),
});

// 2.6. Alimentos Consumidos
export const diaryEatenFoods = sqliteTable('diary_eaten_foods', {
  id: text('id').primaryKey(),
  diaryDate: text('diary_date').notNull().references(() => diaryLogs.date, { onDelete: 'cascade' }),
  mealCategoryId: text('meal_category_id').notNull().references(() => mealCategories.id, { onDelete: 'restrict' }),
  foodName: text('food_name').notNull(),
  amountGrams: real('amount_grams').notNull(),
  caloriesPer100: real('calories_per_100').notNull(),
  proteinPer100: real('protein_per_100').notNull(),
  carbsPer100: real('carbs_per_100').notNull(),
  fatPer100: real('fat_per_100').notNull(),
  servingSize: real('serving_size'),
  servingUnit: text('serving_unit'),
  foodId: text('food_id').references(() => customFoods.id, { onDelete: 'set null' }),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index('idx_diary_eaten_date').on(table.diaryDate),
]);

// 2.7. Exercícios do Diário
export const diaryExercises = sqliteTable('diary_exercises', {
  id: text('id').primaryKey(),
  diaryDate: text('diary_date').notNull().references(() => diaryLogs.date, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  calories: real('calories').notNull(),
});

// 2.8. Histórico de Peso
export const weightHistory = sqliteTable('weight_history', {
  date: text('date').primaryKey(), // 'YYYY-MM-DD'
  weightKg: real('weight_kg').notNull(),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

// 2.9. Histórico e Controle de Jejum Intermitente
export const fastingLogs = sqliteTable('fasting_logs', {
  id: text('id').primaryKey(),
  protocol: text('protocol').notNull(), // '14:10', '16:8', '18:6', '20:4', 'custom'
  targetHours: real('target_hours').notNull(),
  startTime: text('start_time').notNull(), // ISO String
  endTime: text('end_time'), // ISO String (null se ativo)
  status: text('status').notNull(), // 'active', 'completed', 'cancelled'
  notes: text('notes'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});


// --- Relations ---

export const diaryLogsRelations = relations(diaryLogs, ({ many }) => ({
  eatenFoods: many(diaryEatenFoods),
  exercises: many(diaryExercises),
}));

export const diaryEatenFoodsRelations = relations(diaryEatenFoods, ({ one }) => ({
  log: one(diaryLogs, {
    fields: [diaryEatenFoods.diaryDate],
    references: [diaryLogs.date],
  }),
  category: one(mealCategories, {
    fields: [diaryEatenFoods.mealCategoryId],
    references: [mealCategories.id],
  }),
  food: one(customFoods, {
    fields: [diaryEatenFoods.foodId],
    references: [customFoods.id],
  }),
}));

export const diaryExercisesRelations = relations(diaryExercises, ({ one }) => ({
  log: one(diaryLogs, {
    fields: [diaryExercises.diaryDate],
    references: [diaryLogs.date],
  }),
}));

export const customMealsRelations = relations(customMeals, ({ many }) => ({
  ingredients: many(customMealIngredients),
}));

export const customMealIngredientsRelations = relations(customMealIngredients, ({ one }) => ({
  meal: one(customMeals, {
    fields: [customMealIngredients.customMealId],
    references: [customMeals.id],
  }),
  food: one(customFoods, {
    fields: [customMealIngredients.foodId],
    references: [customFoods.id],
  }),
}));
