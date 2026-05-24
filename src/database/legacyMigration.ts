import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from './client';
import * as schema from './schema';
import { eq, sql } from 'drizzle-orm';

const MIGRATION_FLAG = 'sqlite_migrated_v5';

export const forceLegacyMigration = async () => {
  await AsyncStorage.removeItem(MIGRATION_FLAG);
  await runLegacyMigration();
};

export const runLegacyMigration = async (): Promise<boolean> => {
  const isMigrated = await AsyncStorage.getItem(MIGRATION_FLAG);
  if (isMigrated === 'true') {
    return false;
  }

  console.log('Starting legacy migration from AsyncStorage to SQLite...');

  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const allData = await AsyncStorage.multiGet(allKeys);
    const dataMap = new Map(allData.map(([key, value]) => [key, value]));

    await db.transaction(async (tx) => {
      // 1. User Targets & Settings (Smarter detection)
      const macroTargetsStr = dataMap.get('macro_targets');
      const userTargetsStr = dataMap.get('user_targets');
      
      let safeTargets = {
        calories: 2000,
        protein: 150,
        carbs: 200,
        fat: 65,
        water: 2500,
      };

      if (macroTargetsStr) {
        const obj = JSON.parse(macroTargetsStr);
        safeTargets = { ...safeTargets, ...obj };
      } else if (userTargetsStr) {
        const obj = JSON.parse(userTargetsStr);
        safeTargets = { ...safeTargets, ...obj };
      } else {
        // Try individual keys from new export format
        const c = dataMap.get('target_calories');
        const p = dataMap.get('target_protein');
        const cr = dataMap.get('target_carbs');
        const f = dataMap.get('target_fat');
        const w = dataMap.get('target_water');
        
        if (c) safeTargets.calories = Number(c);
        if (p) safeTargets.protein = Number(p);
        if (cr) safeTargets.carbs = Number(cr);
        if (f) safeTargets.fat = Number(f);
        if (w) safeTargets.water = Number(w);
      }

      await tx.insert(schema.userSettings).values([
        { key: 'target_calories', value: String(safeTargets.calories) },
        { key: 'target_protein', value: String(safeTargets.protein) },
        { key: 'target_carbs', value: String(safeTargets.carbs) },
        { key: 'target_fat', value: String(safeTargets.fat) },
        { key: 'target_water', value: String(safeTargets.water) },
        { key: 'macro_targets', value: JSON.stringify(safeTargets) },
      ]).onConflictDoUpdate({
        target: schema.userSettings.key,
        set: { value: sql`excluded.value` }
      });

      const metabolismEnabled = dataMap.get('metabolism_enabled');
      if (metabolismEnabled) {
        await tx.insert(schema.userSettings).values({
          key: 'metabolism_enabled',
          value: metabolismEnabled,
        }).onConflictDoNothing();
      }

      // 2. Meal Metadata (Categories)
      const mealMetaStr = dataMap.get('meal_metadata');
      if (mealMetaStr) {
        const mealMeta = JSON.parse(mealMetaStr);
        let order = 0;
        for (const [id, info] of Object.entries(mealMeta) as [string, any][]) {
          await tx.insert(schema.mealCategories).values({
            id,
            name: info.name,
            color: info.color,
            icon: info.icon,
            displayOrder: order++,
          }).onConflictDoNothing();
        }
      } else {
        // Default categories if none found
        const defaults = [
          { id: 'breakfast', name: 'Café da Manhã', color: '#4ADE80', icon: 'Sunset', displayOrder: 0 },
          { id: 'lunch', name: 'Almoço', color: '#60A5FA', icon: 'UtensilsCrossed', displayOrder: 1 },
          { id: 'dinner', name: 'Jantar', color: '#8FAEEB', icon: 'Moon', displayOrder: 2 },
          { id: 'snacks', name: 'Lanches', color: '#FBBF24', icon: 'Cookie', displayOrder: 3 },
          { id: 'free_meal', name: 'Refeição Livre', color: '#F87171', icon: 'Pizza', displayOrder: 4 },
        ];
        for (const cat of defaults) {
          await tx.insert(schema.mealCategories).values(cat).onConflictDoNothing();
        }
      }

      // 3. Custom Foods
      const customFoodsStr = dataMap.get('custom_foods');
      if (customFoodsStr) {
        const customFoods = JSON.parse(customFoodsStr);
        for (const food of customFoods) {
          await tx.insert(schema.customFoods).values({
            id: food.id,
            name: food.name,
            calories: food.calories,
            protein: food.protein,
            carbs: food.carbs,
            fat: food.fat,
            servingSize: food.servingSize,
            servingUnit: food.servingUnit,
            imageUrl: food.image,
          }).onConflictDoNothing();
        }
      }

      // 4. Custom Meals
      const customMealsStr = dataMap.get('custom_meals_lib');
      if (customMealsStr) {
        const customMeals = JSON.parse(customMealsStr);
        for (const meal of customMeals) {
          await tx.insert(schema.customMeals).values({
            id: meal.id,
            name: meal.name,
          }).onConflictDoNothing();

          for (let i = 0; i < meal.ingredients.length; i++) {
            const ing = meal.ingredients[i];
            await tx.insert(schema.customMealIngredients).values({
              id: `${meal.id}_${ing.foodId}_${i}`,
              customMealId: meal.id,
              foodId: ing.foodId,
              amountGrams: ing.amountGrams,
            }).onConflictDoNothing();
          }
        }
      }

      // 5. Weight History
      const weightHistoryStr = dataMap.get('weight_history');
      if (weightHistoryStr) {
        const weightHistory = JSON.parse(weightHistoryStr);
        for (const entry of weightHistory) {
          await tx.insert(schema.weightHistory).values({
            date: entry.date,
            weightKg: entry.weight,
          }).onConflictDoUpdate({
            target: schema.weightHistory.date,
            set: { weightKg: entry.weight }
          });
        }
      }

      // 5.1 Profile, Ratios and other simple settings
      const profileStr = dataMap.get('user_profile');
      if (profileStr) {
        await tx.insert(schema.userSettings).values({
          key: 'user_profile',
          value: profileStr,
        }).onConflictDoUpdate({
          target: schema.userSettings.key,
          set: { value: profileStr }
        });
      }

      const ratiosStr = dataMap.get('macro_ratios');
      if (ratiosStr) {
        await tx.insert(schema.userSettings).values({
          key: 'macro_ratios',
          value: ratiosStr,
        }).onConflictDoUpdate({
          target: schema.userSettings.key,
          set: { value: ratiosStr }
        });
      }

      const themeStr = dataMap.get('user_theme');
      if (themeStr) {
        await tx.insert(schema.userSettings).values({
          key: 'user_theme',
          value: themeStr,
        }).onConflictDoUpdate({
          target: schema.userSettings.key,
          set: { value: themeStr }
        });
      }

      const scanHistoryStr = dataMap.get('barcode_scan_history');
      if (scanHistoryStr) {
        await tx.insert(schema.userSettings).values({
          key: 'barcode_scan_history',
          value: scanHistoryStr,
        }).onConflictDoUpdate({
          target: schema.userSettings.key,
          set: { value: scanHistoryStr }
        });
      }

      // 6. Daily Logs (Diary)
      const dailyKeys = allKeys.filter(k => k.startsWith('daily_') && !k.startsWith('daily_exercises_') && !k.startsWith('daily_water_') && !k.startsWith('daily_exercise_'));
      
      for (const key of dailyKeys) {
        const date = key.replace('daily_', '');
        const mealsStr = dataMap.get(key);
        if (!mealsStr) continue;

        const meals = JSON.parse(mealsStr);
        const waterStr = dataMap.get(`daily_water_${date}`) || '0';
        const waterIntake = parseInt(waterStr, 10);

        await tx.insert(schema.diaryLogs).values({
          date,
          waterIntake,
          targetCalories: safeTargets.calories,
          targetProtein: safeTargets.protein,
          targetCarbs: safeTargets.carbs,
          targetFat: safeTargets.fat,
          targetWater: safeTargets.water,
        }).onConflictDoUpdate({
          target: schema.diaryLogs.date,
          set: { waterIntake }
        });

        for (const [mealId, foods] of Object.entries(meals) as [string, any[]][]) {
          for (const food of foods) {
            const amount = food.amountGrams || 100; // Fallback to 100 to avoid div by zero
            await tx.insert(schema.diaryEatenFoods).values({
              id: food.id,
              diaryDate: date,
              mealCategoryId: mealId,
              foodName: food.name,
              amountGrams: food.amountGrams || 0,
              caloriesPer100: food.calories / (amount / 100), // Approximate 100g value if not stored
              proteinPer100: food.protein / (amount / 100),
              carbsPer100: food.carbs / (amount / 100),
              fatPer100: food.fat / (amount / 100),
              servingSize: food.servingSize,
              servingUnit: food.servingUnit,
              foodId: food.id.startsWith('st-') ? null : food.id, // Only link if it's not a static food ID
            }).onConflictDoNothing();
          }
        }

        // Exercises for this day
        const exercisesStr = dataMap.get(`daily_exercises_${date}`);
        if (exercisesStr) {
          const exercises = JSON.parse(exercisesStr);
          for (const ex of exercises) {
            await tx.insert(schema.diaryExercises).values({
              id: ex.id,
              diaryDate: date,
              name: ex.name,
              calories: ex.calories,
            }).onConflictDoNothing();
          }
        }
      }
    });

    await AsyncStorage.setItem(MIGRATION_FLAG, 'true');
    console.log('Legacy migration completed successfully.');
    return true;
  } catch (error) {
    console.error('Error during legacy migration:', error);
    // We don't set the flag so it can retry next time
    return false;
  }
};
