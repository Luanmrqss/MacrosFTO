import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import CustomAlert, { AlertType } from "../components/CustomAlert";
import { WeightPoint } from "../services/metabolismService";
import { getLocalDateString } from "../utils/dateUtils";
import { generateId } from "../utils/uuid";
import { db, useAppMigrations } from "../database/client";
import { runLegacyMigration } from "../database/legacyMigration";
import { FoodService } from "../database/services/FoodService";
import { MealService } from "../database/services/MealService";
import { DiaryService } from "../database/services/DiaryService";
import { SettingsService } from "../database/services/SettingsService";
import { staticFoodDatabase } from "../services/foodDatabase";

export interface Food {
  id?: string;
  name: string;
  calories: number; // always per 100g internally
  protein: number; // always per 100g internally
  carbs: number; // always per 100g internally
  fat: number; // always per 100g internally
  servingSize?: number; // suggested portion size (UI only)
  servingUnit?: string; // unit of measure (e.g. "g", "un", "ml")
  image?: string; // optional image URL
}

export interface EatenFood extends Food {
  id: string;
  amountGrams: number;
  foodId?: string | null;
}

// A "custom meal" is a named collection of food ingredients
export interface MealIngredient {
  foodId: string;
  foodName: string;
  amountGrams: number;
  // per 100g values stored for recalculation
  caloriesPer100: number;
  proteinPer100: number;
  carbsPer100: number;
  fatPer100: number;
}

export interface CustomMeal {
  id: string;
  name: string;
  ingredients: MealIngredient[];
  // totals (calculated)
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalGrams: number;
}

export interface Targets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  water: number; // in ml
}

export type MealKey = string;

export interface Meals {
  [key: string]: EatenFood[];
}

export interface ExerciseItem {
  id: string;
  name: string;
  calories: number;
}

export interface MealInfo {
  name: string;
  color: string;
  icon: string;
}

export interface MealMetadata {
  [key: string]: MealInfo;
}

export interface PendingDelete {
  mealKey: MealKey;
  food: EatenFood;
}

interface MacrosContextType {
  targets: Targets;
  setTargets: (t: Targets) => Promise<void>;
  meals: Meals;
  mealMetadata: MealMetadata;
  updateMealMetadata: (key: MealKey, info: MealInfo) => Promise<void>;
  customFoods: Food[];
  customMeals: CustomMeal[];
  addFoodToMeal: (mealKey: MealKey, food: Food, amountGrams: number) => void;
  addMultipleFoodsToMeal: (mealKey: MealKey, foods: Array<{ food: Food; amountGrams: number }>) => void;
  removeFoodFromMeal: (mealKey: MealKey, eatenFoodId: string) => void;
  undoRemoveFood: () => void;
  pendingDelete: PendingDelete | null;
  updateFoodInMeal: (
    mealKey: MealKey,
    eatenFoodId: string,
    newAmountGrams: number,
  ) => void;
  addCustomFood: (food: Omit<Food, "id">) => Promise<void>;
  updateCustomFood: (id: string, food: Omit<Food, "id">) => Promise<void>;
  deleteCustomFood: (id: string) => Promise<void>;
  addCustomMeal: (meal: Omit<CustomMeal, "id">) => Promise<void>;
  updateCustomMeal: (id: string, meal: Omit<CustomMeal, "id">) => Promise<void>;
  deleteCustomMeal: (id: string) => Promise<void>;
  exportData: () => Promise<string>;
  importData: (json: string) => Promise<boolean>;
  showAlert: (
    title: string,
    message: string,
    type?: AlertType,
    buttons?: any[],
  ) => void;
  isLoading: boolean;
  exerciseCalories: number;
  exercises: ExerciseItem[];
  addExercise: (name: string, calories: number) => void;
  removeExercise: (id: string) => void;
  waterIntake: number;
  addWater: (ml: number) => void;
  setWater: (ml: number) => void;
  addCustomMealToDaily: (mealKey: MealKey, customMeal: CustomMeal) => void;
  addNewMeal: (name: string, color: string, icon: string) => Promise<void>;
  deleteMeal: (mealKey: MealKey) => Promise<void>;
  currentDate: string;
  setCurrentDate: (date: string) => void;
  adjustedTargets: Targets;
  // ── Adaptive Metabolism ──────────────────────────────────────────
  metabolismEnabled: boolean;
  setMetabolismEnabled: (v: boolean) => Promise<void>;
  weightHistory: WeightPoint[];
  addWeightEntry: (date: string, weightKg: number) => Promise<void>;
}

export const MacrosContext = createContext<MacrosContextType | undefined>(
  undefined,
);

export const useMacros = () => {
  const context = useContext(MacrosContext);
  if (context === undefined) {
    throw new Error("useMacros must be used within a MacrosProvider");
  }
  return context;
};

const DEFAULT_TARGETS: Targets = {
  calories: 2000,
  protein: 150,
  carbs: 200,
  fat: 65,
  water: 2500,
};

const getEmptyMeals = (): Meals => ({
  breakfast: [],
  lunch: [],
  dinner: [],
  snacks: [],
});

const DEFAULT_MEAL_METADATA: MealMetadata = {
  breakfast: { name: "Café da Manhã", color: "#4ADE80", icon: "Sunset" },
  lunch: { name: "Almoço", color: "#60A5FA", icon: "UtensilsCrossed" },
  dinner: { name: "Jantar", color: "#8FAEEB", icon: "Moon" },
  snacks: { name: "Lanches", color: "#FBBF24", icon: "Cookie" },
  free_meal: { name: "Refeição Livre", color: "#F87171", icon: "Pizza" },
};

interface Props {
  children: ReactNode;
}

export const MacrosProvider: React.FC<Props> = ({ children }) => {
  const { success: migrationsSuccess, error: migrationsError } = useAppMigrations();
  const [targets, setTargetsState] = useState<Targets>(DEFAULT_TARGETS);
  const [meals, setMeals] = useState<Meals>(getEmptyMeals());
  const [customFoods, setCustomFoods] = useState<Food[]>([]);
  const [customMeals, setCustomMeals] = useState<CustomMeal[]>([]);
  const [mealMetadata, setMealMetadata] = useState<MealMetadata>(
    DEFAULT_MEAL_METADATA,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(getLocalDateString());
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [waterIntake, setWaterIntake] = useState(0);
  const exerciseCalories = exercises.reduce((sum, ex) => sum + ex.calories, 0);
  // ── Adaptive Metabolism state ────────────────────────────────────
  const [metabolismEnabled, setMetabolismEnabledState] = useState(false);
  const [weightHistory, setWeightHistory] = useState<WeightPoint[]>([]);

  // ── Undo delete ──────────────────────────────────
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const pendingDeleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const adjustedTargets: Targets = useMemo(() => {
    if (exerciseCalories === 0) return targets;

    // Distribute proportionally between carbs and fat
    const carbCals = targets.carbs * 4;
    const fatCals = targets.fat * 9;
    const totalFlexCals = carbCals + fatCals;

    if (totalFlexCals === 0) {
      return {
        ...targets,
        calories: targets.calories + exerciseCalories,
        carbs: targets.carbs + Math.ceil(exerciseCalories / 4),
      };
    }

    const extraCarbCals = exerciseCalories * (carbCals / totalFlexCals);
    const extraFatCals = exerciseCalories * (fatCals / totalFlexCals);

    return {
      ...targets,
      calories: targets.calories + exerciseCalories,
      carbs: targets.carbs + Math.ceil(extraCarbCals / 4),
      fat: targets.fat + Math.ceil(extraFatCals / 9),
    };
  }, [targets, exerciseCalories]);

  // Alert State
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type?: AlertType;
    buttons?: any[];
  }>({
    visible: false,
    title: "",
    message: "",
  });

  useEffect(() => {
    if (migrationsSuccess) {
      // Run migration (which now includes internal logic to skip if already done)
      runLegacyMigration()
        .then((didRun) => {
           // Only run cleanup if a migration was actually performed
           if (didRun) {
             return MealService.cleanupDuplicateIngredients();
           }
        })
        .then(() => loadData());
    }
  }, [migrationsSuccess, currentDate]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const storedFoods = await FoodService.getAllCustomFoods();
      setCustomFoods(storedFoods.map(f => ({
        id: f.id,
        name: f.name,
        calories: f.calories,
        protein: f.protein,
        carbs: f.carbs,
        fat: f.fat,
        servingSize: f.servingSize ?? undefined,
        servingUnit: f.servingUnit ?? undefined,
        image: f.imageUrl ?? undefined,
      })));

      const storedMealsLib = await MealService.getAllCustomMeals();
      setCustomMeals(storedMealsLib.map(m => {
        const ingredients = m.ingredients.map(ing => {
          const food = ing.food || staticFoodDatabase.find(sf => sf.id === ing.foodId);
          return {
            foodId: ing.foodId,
            foodName: food?.name || "Alimento Removido",
            amountGrams: ing.amountGrams,
            caloriesPer100: food?.calories || 0,
            proteinPer100: food?.protein || 0,
            carbsPer100: food?.carbs || 0,
            fatPer100: food?.fat || 0,
          };
        });

        return {
          id: m.id,
          name: m.name,
          ingredients,
          totalGrams: Math.round(ingredients.reduce((acc, ing) => acc + ing.amountGrams, 0)),
          totalCalories: Math.round(ingredients.reduce((acc, ing) => acc + (ing.caloriesPer100 * ing.amountGrams) / 100, 0)),
          totalProtein: Math.round(ingredients.reduce((acc, ing) => acc + (ing.proteinPer100 * ing.amountGrams) / 100, 0)),
          totalCarbs: Math.round(ingredients.reduce((acc, ing) => acc + (ing.carbsPer100 * ing.amountGrams) / 100, 0)),
          totalFat: Math.round(ingredients.reduce((acc, ing) => acc + (ing.fatPer100 * ing.amountGrams) / 100, 0)),
        };
      }));

      // 1. Load targets from SQLite (Try JSON format first)
      const targetsStored = await SettingsService.getSetting("macro_targets");
      if (targetsStored) {
        try {
          const parsed = JSON.parse(targetsStored);
          setTargetsState({
            calories: Number(parsed.calories ?? 2000),
            protein: Number(parsed.protein ?? 150),
            carbs: Number(parsed.carbs ?? 200),
            fat: Number(parsed.fat ?? 65),
            water: Number(parsed.water ?? 2500),
          });
        } catch (e) {
          console.error("Failed to parse macro_targets JSON", e);
        }
      } else {
        // Fallback to individual keys for backward compatibility
        const targetCals = await SettingsService.getSetting('target_calories');
        if (targetCals) {
          setTargetsState({
            calories: Number(targetCals),
            protein: Number(await SettingsService.getSetting('target_protein') || 150),
            carbs: Number(await SettingsService.getSetting('target_carbs') || 200),
            fat: Number(await SettingsService.getSetting('target_fat') || 65),
            water: Number(await SettingsService.getSetting('target_water') || 2500),
          });
        }
      }

      // 2. Load metabolism setting
      const metabolismStored = await SettingsService.getSetting("metabolism_enabled");
      setMetabolismEnabled(metabolismStored === "true");

      const storedMeta = await MealService.getAllCategories();
      
      // Safety check: Ensure all default categories exist in the DB
      const storedIds = new Set(storedMeta.map(m => m.id));
      for (const [id, info] of Object.entries(DEFAULT_MEAL_METADATA)) {
        if (!storedIds.has(id)) {
          await MealService.upsertCategory({
            id,
            name: info.name,
            color: info.color,
            icon: info.icon,
            displayOrder: Object.keys(DEFAULT_MEAL_METADATA).indexOf(id)
          });
          // Refresh storedMeta after inserting missing defaults
          const updatedMeta = await MealService.getAllCategories();
          storedMeta.splice(0, storedMeta.length, ...updatedMeta);
          break; // One refresh is enough as we loop
        }
      }

      let currentMeta: MealMetadata = { ...DEFAULT_MEAL_METADATA };
      if (storedMeta.length > 0) {
        storedMeta.forEach(cat => {
          currentMeta[cat.id] = { name: cat.name, color: cat.color, icon: cat.icon };
        });
      }
      setMealMetadata(currentMeta);

      const dailyLog = await DiaryService.getDailyLog(currentDate);
      if (dailyLog) {
        setWaterIntake(dailyLog.waterIntake || 0);
      } else {
        setWaterIntake(0);
      }

      const eatenFoods = await DiaryService.getEatenFoods(currentDate);
      const mealsObj: Meals = {};
      Object.keys(currentMeta).forEach(key => mealsObj[key] = []);
      
      eatenFoods.forEach(f => {
        if (!mealsObj[f.mealCategoryId]) mealsObj[f.mealCategoryId] = [];
        mealsObj[f.mealCategoryId].push({
          id: f.id,
          name: f.foodName,
          amountGrams: f.amountGrams,
          calories: Math.ceil((f.caloriesPer100 * f.amountGrams) / 100),
          protein: Math.ceil((f.proteinPer100 * f.amountGrams) / 100),
          carbs: Math.ceil((f.carbsPer100 * f.amountGrams) / 100),
          fat: Math.ceil((f.fatPer100 * f.amountGrams) / 100),
          servingSize: f.servingSize ?? undefined,
          servingUnit: f.servingUnit ?? undefined,
          foodId: f.foodId,
        });
      });
      setMeals(mealsObj);

      const dailyExercises = await DiaryService.getExercises(currentDate);
      setExercises(dailyExercises.map(ex => ({
        id: ex.id,
        name: ex.name,
        calories: ex.calories,
      })));

      const metaEnabled = await SettingsService.getSetting("metabolism_enabled");
      setMetabolismEnabledState(metaEnabled === "true");

      const weightHist = await SettingsService.getWeightHistory();
      setWeightHistory(weightHist.map(h => ({ date: h.date, weight: h.weightKg })));

    } catch (e) {
      console.error("Failed to load data from SQLite", e);
    }
    setIsLoading(false);
  };

  const setTargets = async (newTargets: Targets) => {
    setTargetsState(newTargets);
    try {
      await SettingsService.setSetting('target_calories', String(newTargets.calories));
      await SettingsService.setSetting('target_protein', String(newTargets.protein));
      await SettingsService.setSetting('target_carbs', String(newTargets.carbs));
      await SettingsService.setSetting('target_fat', String(newTargets.fat));
      await SettingsService.setSetting('target_water', String(newTargets.water));

      // Also update/upsert diary_log for today
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: newTargets.calories,
        targetProtein: newTargets.protein,
        targetCarbs: newTargets.carbs,
        targetFat: newTargets.fat,
        targetWater: newTargets.water,
      });
    } catch (e) {
      console.error("Failed to save targets", e);
    }
  };

  const setMetabolismEnabled = async (v: boolean) => {
    setMetabolismEnabledState(v);
    try {
      await SettingsService.setSetting("metabolism_enabled", v ? "true" : "false");
    } catch (e) {
      console.error("Failed to save metabolism_enabled", e);
    }
  };

  const addWeightEntry = async (date: string, weightKg: number) => {
    setWeightHistory((prev) => {
      const filtered = prev.filter((p) => p.date !== date);
      const next = [...filtered, { date, weight: weightKg }]
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-90);
      return next;
    });

    try {
      await SettingsService.addWeightEntry(date, weightKg);
      // Profile sync - keep the current weight updated in user_profile setting
      const storedProfile = await SettingsService.getSetting("user_profile");
      if (storedProfile) {
        const profile = JSON.parse(storedProfile);
        if (profile.weightKg !== String(weightKg)) {
          profile.weightKg = String(weightKg);
          await SettingsService.setSetting("user_profile", JSON.stringify(profile));
        }
      }
    } catch (e) {
      console.error("Failed to sync weight with profile", e);
    }
  };

  const updateMealMetadata = async (key: MealKey, info: MealInfo) => {
    const newMeta = { ...mealMetadata, [key]: info };
    setMealMetadata(newMeta);
    try {
      await MealService.upsertCategory({
        id: key,
        name: info.name,
        color: info.color,
        icon: info.icon,
        displayOrder: Object.keys(mealMetadata).indexOf(key),
      });
    } catch (e) {
      console.error("Failed to save meal metadata", e);
    }
  };

  const addExercise = async (name: string, calories: number) => {
    const id = generateId();
    const ex = { id, name, calories };
    setExercises([...exercises, ex]);
    try {
      // Ensure daily log exists
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetWater: targets.water,
      });
      await DiaryService.addExercise({
        id,
        diaryDate: currentDate,
        name,
        calories,
      });
    } catch (e) {
      console.error("Failed to save exercise", e);
    }
  };

  const removeExercise = async (id: string) => {
    setExercises(exercises.filter((ex) => ex.id !== id));
    try {
      await DiaryService.removeExercise(id);
    } catch (e) {
      console.error("Failed to remove exercise", e);
    }
  };

  const addWater = async (ml: number) => {
    const newVal = Math.max(0, waterIntake + ml);
    setWaterIntake(newVal);
    try {
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetWater: targets.water,
        waterIntake: newVal,
      });
      await DiaryService.updateWaterIntake(currentDate, newVal);
    } catch (e) {
      console.error("Failed to save water", e);
    }
  };

  const setWater = async (ml: number) => {
    const newVal = Math.max(0, ml);
    setWaterIntake(newVal);
    try {
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetWater: targets.water,
        waterIntake: newVal,
      });
      await DiaryService.updateWaterIntake(currentDate, newVal);
    } catch (e) {
      console.error("Failed to save water", e);
    }
  };

  const addFoodToMeal = async (mealKey: MealKey, food: Food, amountGrams: number) => {
    const id = generateId();
    const originalFoodId = food.id && !food.id.startsWith('st-') ? food.id : null;
    const eatenFood: EatenFood = {
      ...food,
      id,
      amountGrams,
      foodId: originalFoodId,
      // Calculate macros for the specific amount (always based on 100g internal storage)
      calories: Math.ceil((food.calories * amountGrams) / 100),
      protein:  Math.ceil((food.protein * amountGrams) / 100),
      carbs:    Math.ceil((food.carbs * amountGrams) / 100),
      fat:      Math.ceil((food.fat * amountGrams) / 100),
    };

    setMeals((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), eatenFood],
    }));

    try {
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetWater: targets.water,
      });
      await DiaryService.addEatenFood({
        id,
        diaryDate: currentDate,
        mealCategoryId: mealKey,
        foodName: food.name,
        amountGrams,
        caloriesPer100: food.calories,
        proteinPer100: food.protein,
        carbsPer100: food.carbs,
        fatPer100: food.fat,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
        foodId: originalFoodId,
      });
    } catch (e) {
      console.error("Failed to add food to meal in SQLite", e);
    }
  };

  const addMultipleFoodsToMeal = async (mealKey: MealKey, items: Array<{ food: Food; amountGrams: number }>) => {
    const newEaten: EatenFood[] = items.map(({ food, amountGrams }) => ({
      ...food,
      id: generateId(),
      amountGrams,
      foodId: food.id && !food.id.startsWith('st-') ? food.id : null,
      calories: Math.ceil((food.calories * amountGrams) / 100),
      protein:  Math.ceil((food.protein * amountGrams) / 100),
      carbs:    Math.ceil((food.carbs * amountGrams) / 100),
      fat:      Math.ceil((food.fat * amountGrams) / 100),
    }));

    setMeals((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), ...newEaten],
    }));

    try {
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetWater: targets.water,
      });
      for (let i = 0; i < newEaten.length; i++) {
        const eaten = newEaten[i];
        const originalFood = items[i].food;
        await DiaryService.addEatenFood({
          id: eaten.id,
          diaryDate: currentDate,
          mealCategoryId: mealKey,
          foodName: eaten.name,
          amountGrams: eaten.amountGrams,
          caloriesPer100: originalFood.calories,
          proteinPer100: originalFood.protein,
          carbsPer100: originalFood.carbs,
          fatPer100: originalFood.fat,
          servingSize: eaten.servingSize,
          servingUnit: eaten.servingUnit,
          foodId: eaten.foodId,
        });
      }
    } catch (e) {
      console.error("Failed to add multiple foods to meal in SQLite", e);
    }
  };

  const addCustomMealToDaily = async (mealKey: MealKey, customMeal: CustomMeal) => {
    const newFoods: EatenFood[] = customMeal.ingredients.map((ing) => ({
      id: generateId(),
      name: ing.foodName,
      amountGrams: ing.amountGrams,
      calories: Math.ceil((ing.caloriesPer100 * ing.amountGrams) / 100),
      protein:  Math.ceil((ing.proteinPer100 * ing.amountGrams) / 100),
      carbs:    Math.ceil((ing.carbsPer100 * ing.amountGrams) / 100),
      fat:      Math.ceil((ing.fatPer100 * ing.amountGrams) / 100),
    }));

    setMeals((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), ...newFoods],
    }));

    try {
      await DiaryService.upsertDailyLog(currentDate, {
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetWater: targets.water,
      });
      for (const food of newFoods) {
        // We need the per 100 values which are in the ingredient
        const ing = customMeal.ingredients.find(i => i.foodName === food.name);
        await DiaryService.addEatenFood({
          id: food.id,
          diaryDate: currentDate,
          mealCategoryId: mealKey,
          foodName: food.name,
          amountGrams: food.amountGrams,
          caloriesPer100: ing?.caloriesPer100 || 0,
          proteinPer100: ing?.proteinPer100 || 0,
          carbsPer100: ing?.carbsPer100 || 0,
          fatPer100: ing?.fatPer100 || 0,
          foodId: ing?.foodId,
        });
      }
    } catch (e) {
      console.error("Failed to add custom meal to daily in SQLite", e);
    }
  };

  const removeFoodFromMeal = async (mealKey: MealKey, eatenFoodId: string) => {
    // Read the current value to find the food before the functional update
    const foodToDelete = meals[mealKey]?.find((f) => f.id === eatenFoodId);
    if (!foodToDelete) return;

    setMeals((prev) => ({
      ...prev,
      [mealKey]: (prev[mealKey] || []).filter((f) => f.id !== eatenFoodId),
    }));

    try {
      await DiaryService.removeEatenFood(eatenFoodId);
    } catch (e) {
      console.error("Failed to remove food from meal in SQLite", e);
    }

    // Cancel any previous pending delete before starting a new one
    if (pendingDeleteTimer.current) clearTimeout(pendingDeleteTimer.current);

    setPendingDelete({ mealKey, food: foodToDelete });
    pendingDeleteTimer.current = setTimeout(() => {
      setPendingDelete(null);
      pendingDeleteTimer.current = null;
    }, 3500);
  };

  const undoRemoveFood = async () => {
    if (!pendingDelete || !pendingDeleteTimer.current) return;
    clearTimeout(pendingDeleteTimer.current);
    pendingDeleteTimer.current = null;

    const { mealKey, food } = pendingDelete;
    setMeals((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), food],
    }));

    try {
      await DiaryService.addEatenFood({
        id: food.id,
        diaryDate: currentDate,
        mealCategoryId: mealKey,
        foodName: food.name,
        amountGrams: food.amountGrams,
        caloriesPer100: (food.calories * 100) / food.amountGrams,
        proteinPer100: (food.protein * 100) / food.amountGrams,
        carbsPer100: (food.carbs * 100) / food.amountGrams,
        fatPer100: (food.fat * 100) / food.amountGrams,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
        foodId: food.foodId,
      });
    } catch (e) {
      console.error("Failed to undo food removal in SQLite", e);
    }

    setPendingDelete(null);
  };

  const updateFoodInMeal = async (
    mealKey: MealKey,
    eatenFoodId: string,
    newAmountGrams: number,
  ) => {
    setMeals((prev) => ({
      ...prev,
      [mealKey]: (prev[mealKey] || []).map((f) => {
        if (f.id === eatenFoodId) {
          const ratio = newAmountGrams / f.amountGrams;
          return {
            ...f,
            amountGrams: newAmountGrams,
            calories: Math.ceil(f.calories * ratio),
            protein:  Math.ceil(f.protein * ratio),
            carbs:    Math.ceil(f.carbs * ratio),
            fat:      Math.ceil(f.fat * ratio),
          };
        }
        return f;
      }),
    }));

    try {
      await DiaryService.updateEatenFoodAmount(eatenFoodId, newAmountGrams);
    } catch (e) {
      console.error("Failed to update food amount in SQLite", e);
    }
  };

  const addCustomFood = async (food: Omit<Food, "id">) => {
    const id = generateId();
    const newFood: Food = { ...food, id };
    setCustomFoods([...customFoods, newFood]);
    try {
      await FoodService.addCustomFood({
        id,
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
        imageUrl: food.image,
      });
    } catch (e) {
      console.error("Failed to add custom food to SQLite", e);
    }
  };

  const updateCustomFood = async (id: string, food: Omit<Food, "id">) => {
    setCustomFoods(customFoods.map((f) => (f.id === id ? { ...food, id } : f)));
    try {
      await FoodService.updateCustomFood(id, {
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
        imageUrl: food.image,
      });
    } catch (e) {
      console.error("Failed to update custom food in SQLite", e);
    }
  };

  const deleteCustomFood = async (id: string) => {
    setCustomFoods(customFoods.filter((f) => f.id !== id));
    try {
      await FoodService.deleteCustomFood(id);
    } catch (e) {
      console.error("Failed to delete custom food from SQLite", e);
    }
  };

  const addCustomMeal = async (meal: Omit<CustomMeal, "id">) => {
    const id = generateId();
    const newMeal: CustomMeal = { ...meal, id };
    setCustomMeals([...customMeals, newMeal]);
    try {
      await MealService.addCustomMeal(
        meal.name,
        id,
        meal.ingredients.map(ing => ({
          id: generateId(),
          foodId: ing.foodId,
          amountGrams: ing.amountGrams
        }))
      );
    } catch (e) {
      console.error("Failed to add custom meal to SQLite", e);
    }
  };

  const updateCustomMeal = async (id: string, meal: Omit<CustomMeal, "id">) => {
    setCustomMeals(customMeals.map((m) => (m.id === id ? { ...meal, id } : m)));
    try {
      await MealService.updateCustomMeal(
        id,
        meal.name,
        meal.ingredients.map(ing => ({
          id: generateId(),
          foodId: ing.foodId,
          amountGrams: ing.amountGrams
        }))
      );
    } catch (e) {
      console.error("Failed to update custom meal in SQLite", e);
    }
  };

  const deleteCustomMeal = async (id: string) => {
    setCustomMeals(customMeals.filter((m) => m.id !== id));
    try {
      await MealService.deleteCustomMeal(id);
    } catch (e) {
      console.error("Failed to delete custom meal from SQLite", e);
    }
  };

  const exportData = async () => {
    try {
      const data: Record<string, any> = {};

      // 1. Fetch all settings (Profile, Ratios, Targets, etc)
      const settings = await db.query.userSettings.findMany();
      settings.forEach(s => {
        try {
          data[s.key] = JSON.parse(s.value);
        } catch {
          data[s.key] = s.value;
        }
      });

      // 2. Fetch weight history
      const weights = await SettingsService.getWeightHistory();
      data.weight_history = weights.map(w => ({ date: w.date, weight: w.weightKg }));

      // 3. Fetch custom foods
      data.custom_foods = await FoodService.getAllCustomFoods();

      // 4. Fetch custom meals (recipes)
      const mealsLib = await MealService.getAllCustomMeals();
      data.custom_meals_lib = mealsLib.map(m => ({
        id: m.id,
        name: m.name,
        ingredients: m.ingredients.map(ing => ({
          foodId: ing.foodId,
          amountGrams: ing.amountGrams
        }))
      }));

      // 5. Fetch all daily logs (Diary)
      const allLogs = await db.query.diaryLogs.findMany({
        with: {
          eatenFoods: true,
          exercises: true
        }
      });

      allLogs.forEach(log => {
        const date = log.date;
        data[`daily_water_${date}`] = log.waterIntake;
        
        // Group eaten foods by category for legacy JSON compatibility
        const mealsObj: Record<string, any[]> = {};
        log.eatenFoods.forEach(ef => {
          if (!mealsObj[ef.mealCategoryId]) mealsObj[ef.mealCategoryId] = [];
          mealsObj[ef.mealCategoryId].push({
            id: ef.id,
            name: ef.foodName,
            amountGrams: ef.amountGrams,
            calories: Math.ceil((ef.caloriesPer100 * ef.amountGrams) / 100),
            protein: (ef.proteinPer100 * ef.amountGrams) / 100,
            carbs: (ef.carbsPer100 * ef.amountGrams) / 100,
            fat: (ef.fatPer100 * ef.amountGrams) / 100,
            servingSize: ef.servingSize,
            servingUnit: ef.servingUnit,
            foodId: ef.foodId
          });
        });
        data[`daily_${date}`] = mealsObj;
        
        if (log.exercises.length > 0) {
          data[`daily_exercises_${date}`] = log.exercises.map(ex => ({
            id: ex.id,
            name: ex.name,
            calories: ex.calories
          }));
        }
      });

      return JSON.stringify(data);
    } catch (e) {
      console.error("Export failed", e);
      return "";
    }
  };

  const importData = async (json: string) => {
    try {
      const data = JSON.parse(json);
      const pairs: [string, string][] = [];

      for (const [key, value] of Object.entries(data)) {
        pairs.push([key, JSON.stringify(value)]);
      }

      if (pairs.length > 0) {
        // 1. Clear current SQLite data first (to prevent mixing)
        await SettingsService.resetDatabase();
        
        // 2. Clear current context state
        setMeals({});
        setExercises([]);
        setWaterIntake(0);
        
        // 3. Clear AsyncStorage and save new data
        await AsyncStorage.clear();
        await AsyncStorage.multiSet(pairs);
        
        // 4. Reset migration flag to trigger re-migration (V3 is current)
        await AsyncStorage.removeItem("sqlite_migrated_v3");
        
        // 5. Force immediate reload
        await loadData();
      }

      return true;
    } catch (e) {
      console.error("Import failed", e);
      return false;
    }
  };

  const showAlert = (
    title: string,
    message: string,
    type: AlertType = "info",
    buttons?: any[],
  ) => {
    setAlertConfig({
      visible: true,
      title,
      message,
      type,
      buttons,
    });
  };

  const closeAlert = () => {
    setAlertConfig((prev) => ({ ...prev, visible: false }));
  };

  return (
    <MacrosContext.Provider
      value={{
        targets,
        setTargets,
        meals,
        mealMetadata,
        updateMealMetadata,
        customFoods,
        customMeals,
        addFoodToMeal,
        addMultipleFoodsToMeal,
        removeFoodFromMeal,
        undoRemoveFood,
        pendingDelete,
        updateFoodInMeal,
        addCustomFood,
        updateCustomFood,
        deleteCustomFood,
        addCustomMeal,
        updateCustomMeal,
        deleteCustomMeal,
        exportData,
        importData,
        showAlert,
        isLoading,
        exerciseCalories,
        exercises,
        addExercise,
        removeExercise,
        waterIntake,
        addWater,
        setWater,
        addCustomMealToDaily,
        metabolismEnabled,
        setMetabolismEnabled,
        weightHistory,
        addWeightEntry,
        addNewMeal: async (name, color, icon) => {
          const key = `meal_${generateId()}`;
          const newMeta = { ...mealMetadata, [key]: { name, color, icon } };
          setMealMetadata(newMeta);

          const newMeals = { ...meals, [key]: [] };
          setMeals(newMeals);

          try {
            await MealService.upsertCategory({
              id: key,
              name,
              color,
              icon,
              displayOrder: Object.keys(newMeta).length,
            });
          } catch (e) {
            console.error("Failed to add new meal", e);
          }
        },
        deleteMeal: async (mealKey) => {
          const { [mealKey]: _, ...newMeta } = mealMetadata;
          setMealMetadata(newMeta);

          const { [mealKey]: __, ...newMeals } = meals;
          setMeals(newMeals);

          try {
            await MealService.deleteCategory(mealKey);
          } catch (e) {
            console.error("Failed to delete meal", e);
          }
        },
        currentDate,
        setCurrentDate: (date: string) => {
          setIsLoading(true);
          setCurrentDate(date);
        },
        adjustedTargets,
      }}
    >
      {children}
      <CustomAlert
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        buttons={alertConfig.buttons}
        onClose={closeAlert}
      />
    </MacrosContext.Provider>
  );
};
