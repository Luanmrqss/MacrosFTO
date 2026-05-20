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
};

interface Props {
  children: ReactNode;
}

export const MacrosProvider: React.FC<Props> = ({ children }) => {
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
    loadData();
  }, [currentDate]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const storedFoods = await AsyncStorage.getItem("custom_foods");
      if (storedFoods) setCustomFoods(JSON.parse(storedFoods));

      const storedMealsLib = await AsyncStorage.getItem("custom_meals_lib");
      if (storedMealsLib) setCustomMeals(JSON.parse(storedMealsLib));

      const storedTargets = await AsyncStorage.getItem("user_targets");
      if (storedTargets) setTargetsState(JSON.parse(storedTargets));

      const storedMeta = await AsyncStorage.getItem("meal_metadata");
      let currentMeta = DEFAULT_MEAL_METADATA;
      if (storedMeta) {
        currentMeta = JSON.parse(storedMeta);
        setMealMetadata(currentMeta);
      }

      const dailyData = await AsyncStorage.getItem(`daily_${currentDate}`);
      if (dailyData) {
        setMeals(JSON.parse(dailyData));
      } else {
        // Initialize meals with keys from currentMeta
        const initialMeals: Meals = {};
        Object.keys(currentMeta).forEach((key) => {
          initialMeals[key] = [];
        });
        setMeals(initialMeals);
      }

      const dailyExercises = await AsyncStorage.getItem(
        `daily_exercises_${currentDate}`,
      );
      if (dailyExercises) {
        setExercises(JSON.parse(dailyExercises));
      } else {
        const oldExercise = await AsyncStorage.getItem(
          `daily_exercise_${currentDate}`,
        );
        if (oldExercise) {
          const parsed = parseInt(oldExercise, 10);
          if (!isNaN(parsed) && parsed > 0) {
            setExercises([
              { id: "migrated", name: "Exercício Antigo", calories: parsed },
            ]);
          } else {
            setExercises([]);
          }
        } else {
          setExercises([]);
        }
      }

      const dailyWater = await AsyncStorage.getItem(
        `daily_water_${currentDate}`,
      );
      if (dailyWater) {
        setWaterIntake(parseInt(dailyWater, 10) || 0);
      } else {
        setWaterIntake(0);
      }

      // ── Adaptive Metabolism ───────────────────────────────────────
      const metaEnabled = await AsyncStorage.getItem("metabolism_enabled");
      setMetabolismEnabledState(metaEnabled === "true");

      const weightHist = await AsyncStorage.getItem("weight_history");
      if (weightHist) setWeightHistory(JSON.parse(weightHist));
    } catch (e) {
      console.error("Failed to load data", e);
    }
    setIsLoading(false);
  };

  // Reads the latest meals value and persists — avoids stale-closure bugs
  // when multiple updates happen in the same render cycle.
  const saveMealsFn = (updater: (prev: Meals) => Meals) => {
    setMeals((prev) => {
      const next = updater(prev);
      AsyncStorage.setItem(`daily_${currentDate}`, JSON.stringify(next)).catch(
        (e) => console.error("Failed to save data", e),
      );
      return next;
    });
  };

  const setTargets = async (newTargets: Targets) => {
    setTargetsState(newTargets);
    try {
      await AsyncStorage.setItem("user_targets", JSON.stringify(newTargets));
    } catch (e) {
      console.error("Failed to save targets", e);
    }
  };

  const setMetabolismEnabled = async (v: boolean) => {
    setMetabolismEnabledState(v);
    try {
      await AsyncStorage.setItem("metabolism_enabled", v ? "true" : "false");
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
      AsyncStorage.setItem("weight_history", JSON.stringify(next)).catch(
        () => {}
      );
      return next;
    });

    try {
      const storedProfile = await AsyncStorage.getItem("user_profile");
      if (storedProfile) {
        const profile = JSON.parse(storedProfile);
        if (profile.weightKg !== String(weightKg)) {
          profile.weightKg = String(weightKg);
          await AsyncStorage.setItem("user_profile", JSON.stringify(profile));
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
      await AsyncStorage.setItem("meal_metadata", JSON.stringify(newMeta));
    } catch (e) {
      console.error("Failed to save meal metadata", e);
    }
  };

  const saveExercises = async (newExercises: ExerciseItem[]) => {
    setExercises(newExercises);
    try {
      await AsyncStorage.setItem(
        `daily_exercises_${currentDate}`,
        JSON.stringify(newExercises),
      );
    } catch (e) {
      console.error("Failed to save exercises", e);
    }
  };

  const addExercise = (name: string, calories: number) => {
    const ex = { id: generateId(), name, calories };
    saveExercises([...exercises, ex]);
  };

  const removeExercise = (id: string) => {
    saveExercises(exercises.filter((ex) => ex.id !== id));
  };

  const addWater = async (ml: number) => {
    const newVal = Math.max(0, waterIntake + ml);
    setWaterIntake(newVal);
    try {
      await AsyncStorage.setItem(`daily_water_${currentDate}`, String(newVal));
    } catch (e) {
      console.error("Failed to save water", e);
    }
  };

  const setWater = async (ml: number) => {
    const newVal = Math.max(0, ml);
    setWaterIntake(newVal);
    try {
      await AsyncStorage.setItem(`daily_water_${currentDate}`, String(newVal));
    } catch (e) {
      console.error("Failed to save water", e);
    }
  };

  const addFoodToMeal = (mealKey: MealKey, food: Food, amountGrams: number) => {
    const eatenFood: EatenFood = {
      ...food,
      id: generateId(),
      amountGrams,
      // Calculate macros for the specific amount (always based on 100g internal storage)
      calories: Math.ceil((food.calories * amountGrams) / 100),
      protein:  Math.ceil((food.protein * amountGrams) / 100),
      carbs:    Math.ceil((food.carbs * amountGrams) / 100),
      fat:      Math.ceil((food.fat * amountGrams) / 100),
    };

    saveMealsFn((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), eatenFood],
    }));
  };

  const addMultipleFoodsToMeal = (mealKey: MealKey, items: Array<{ food: Food; amountGrams: number }>) => {
    const newEaten: EatenFood[] = items.map(({ food, amountGrams }) => ({
      ...food,
      id: generateId(),
      amountGrams,
      calories: Math.ceil((food.calories * amountGrams) / 100),
      protein:  Math.ceil((food.protein * amountGrams) / 100),
      carbs:    Math.ceil((food.carbs * amountGrams) / 100),
      fat:      Math.ceil((food.fat * amountGrams) / 100),
    }));
    // Use functional updater to guarantee we always append to the latest meals state
    saveMealsFn((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), ...newEaten],
    }));
  };

  const addCustomMealToDaily = (mealKey: MealKey, customMeal: CustomMeal) => {
    const newFoods: EatenFood[] = customMeal.ingredients.map((ing) => ({
      id: generateId(),
      name: ing.foodName,
      amountGrams: ing.amountGrams,
      calories: Math.ceil((ing.caloriesPer100 * ing.amountGrams) / 100),
      protein:  Math.ceil((ing.proteinPer100 * ing.amountGrams) / 100),
      carbs:    Math.ceil((ing.carbsPer100 * ing.amountGrams) / 100),
      fat:      Math.ceil((ing.fatPer100 * ing.amountGrams) / 100),
    }));
    saveMealsFn((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), ...newFoods],
    }));
  };

  const removeFoodFromMeal = (mealKey: MealKey, eatenFoodId: string) => {
    // Read the current value to find the food before the functional update
    const foodToDelete = meals[mealKey]?.find((f) => f.id === eatenFoodId);
    if (!foodToDelete) return;

    saveMealsFn((prev) => ({
      ...prev,
      [mealKey]: (prev[mealKey] || []).filter((f) => f.id !== eatenFoodId),
    }));

    // Cancel any previous pending delete before starting a new one
    if (pendingDeleteTimer.current) clearTimeout(pendingDeleteTimer.current);

    setPendingDelete({ mealKey, food: foodToDelete });
    pendingDeleteTimer.current = setTimeout(() => {
      setPendingDelete(null);
      pendingDeleteTimer.current = null;
    }, 3500);
  };

  const undoRemoveFood = () => {
    if (!pendingDelete || !pendingDeleteTimer.current) return;
    clearTimeout(pendingDeleteTimer.current);
    pendingDeleteTimer.current = null;

    const { mealKey, food } = pendingDelete;
    saveMealsFn((prev) => ({
      ...prev,
      [mealKey]: [...(prev[mealKey] || []), food],
    }));
    setPendingDelete(null);
  };

  const updateFoodInMeal = (
    mealKey: MealKey,
    eatenFoodId: string,
    newAmountGrams: number,
  ) => {
    saveMealsFn((prev) => ({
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
  };

  const addCustomFood = async (food: Omit<Food, "id">) => {
    const newFood: Food = {
      ...food,
      id: generateId(),
    };
    const newList = [...customFoods, newFood];
    setCustomFoods(newList);
    await AsyncStorage.setItem("custom_foods", JSON.stringify(newList));
  };

  const updateCustomFood = async (id: string, food: Omit<Food, "id">) => {
    const newList = customFoods.map((f) => (f.id === id ? { ...food, id } : f));
    setCustomFoods(newList);
    await AsyncStorage.setItem("custom_foods", JSON.stringify(newList));
  };

  const deleteCustomFood = async (id: string) => {
    const newList = customFoods.filter((f) => f.id !== id);
    setCustomFoods(newList);
    await AsyncStorage.setItem("custom_foods", JSON.stringify(newList));
  };

  const addCustomMeal = async (meal: Omit<CustomMeal, "id">) => {
    const newMeal: CustomMeal = {
      ...meal,
      id: generateId(),
    };
    const newList = [...customMeals, newMeal];
    setCustomMeals(newList);
    await AsyncStorage.setItem("custom_meals_lib", JSON.stringify(newList));
  };

  const updateCustomMeal = async (id: string, meal: Omit<CustomMeal, "id">) => {
    const newList = customMeals.map((m) => (m.id === id ? { ...meal, id } : m));
    setCustomMeals(newList);
    await AsyncStorage.setItem("custom_meals_lib", JSON.stringify(newList));
  };

  const deleteCustomMeal = async (id: string) => {
    const newList = customMeals.filter((m) => m.id !== id);
    setCustomMeals(newList);
    await AsyncStorage.setItem("custom_meals_lib", JSON.stringify(newList));
  };

  const exportData = async () => {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      // Filter for all relevant keys used in the app
      const relevantKeys = allKeys.filter(
        (key) =>
          key === "user_profile" ||
          key === "user_targets" ||
          key === "macro_ratios" ||
          key === "weight_history" ||
          key === "meal_metadata" ||
          key === "custom_foods" ||
          key === "custom_meals_lib" ||
          key.startsWith("daily_"),
      );

      const pairs = await AsyncStorage.multiGet(relevantKeys);
      const data: Record<string, any> = {};

      pairs.forEach(([key, value]) => {
        if (value) {
          try {
            data[key] = JSON.parse(value);
          } catch (e) {
            data[key] = value;
          }
        }
      });

      // Include current state for safety
      data.context_targets = targets;
      data.context_custom_foods = customFoods;
      data.context_custom_meals = customMeals;
      data.context_meal_metadata = mealMetadata;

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
        if (key.startsWith("context_")) continue; // skip temporary context markers

        pairs.push([key, JSON.stringify(value)]);

        // Update local state if the key matches a state variable
        if (key === "user_targets" || key === "context_targets") {
          setTargetsState(value as Targets);
        } else if (key === "custom_foods" || key === "context_custom_foods") {
          setCustomFoods(value as Food[]);
        } else if (
          key === "custom_meals_lib" ||
          key === "context_custom_meals"
        ) {
          setCustomMeals(value as CustomMeal[]);
        } else if (key === "meal_metadata" || key === "context_meal_metadata") {
          setMealMetadata(value as MealMetadata);
        }
      }

      if (pairs.length > 0) {
        await AsyncStorage.multiSet(pairs);
      }

      // Reload current day's meals and exercises if they were in the import
      const dailyKey = `daily_${currentDate}`;
      if (data[dailyKey]) {
        setMeals(data[dailyKey]);
      }
      const exerciseKey = `daily_exercises_${currentDate}`;
      if (data[exerciseKey]) {
        setExercises(data[exerciseKey]);
      } else {
        // Try legacy key
        const legacyExKey = `daily_exercise_${currentDate}`;
        if (data[legacyExKey]) {
          const parsed = parseInt(data[legacyExKey], 10);
          if (!isNaN(parsed)) {
            setExercises([
              { id: "migrated", name: "Exercício Antigo", calories: parsed },
            ]);
          }
        }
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

          // Also initialize the meals list for this key if it doesn't exist
          const newMeals = { ...meals, [key]: [] };
          setMeals(newMeals);

          try {
            await AsyncStorage.setItem(
              "meal_metadata",
              JSON.stringify(newMeta),
            );
            await AsyncStorage.setItem(
              `daily_${currentDate}`,
              JSON.stringify(newMeals),
            );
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
            await AsyncStorage.setItem(
              "meal_metadata",
              JSON.stringify(newMeta),
            );
            await AsyncStorage.setItem(
              `daily_${currentDate}`,
              JSON.stringify(newMeals),
            );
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
