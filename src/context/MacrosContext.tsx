import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Food {
  id?: string;
  name: string;
  calories: number; // per 100g
  protein: number;  // per 100g
  carbs: number;    // per 100g
  fat: number;      // per 100g
  image?: string;   // optional image URL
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
}

export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export interface Meals {
  breakfast: EatenFood[];
  lunch: EatenFood[];
  dinner: EatenFood[];
  snacks: EatenFood[];
}

export interface MealInfo {
  name: string;
  color: string;
}

export type MealMetadata = Record<MealKey, MealInfo>;

interface MacrosContextType {
  targets: Targets;
  setTargets: (t: Targets) => Promise<void>;
  meals: Meals;
  mealMetadata: MealMetadata;
  updateMealMetadata: (key: MealKey, info: MealInfo) => Promise<void>;
  customFoods: Food[];
  customMeals: CustomMeal[];
  addFoodToMeal: (mealKey: MealKey, food: Food, amountGrams: number) => void;
  removeFoodFromMeal: (mealKey: MealKey, eatenFoodId: string) => void;
  updateFoodInMeal: (mealKey: MealKey, eatenFoodId: string, newAmountGrams: number) => void;
  addCustomFood: (food: Omit<Food, 'id'>) => Promise<void>;
  updateCustomFood: (id: string, food: Omit<Food, 'id'>) => Promise<void>;
  deleteCustomFood: (id: string) => Promise<void>;
  addCustomMeal: (meal: Omit<CustomMeal, 'id'>) => Promise<void>;
  updateCustomMeal: (id: string, meal: Omit<CustomMeal, 'id'>) => Promise<void>;
  deleteCustomMeal: (id: string) => Promise<void>;
  isLoading: boolean;
}

export const MacrosContext = createContext<MacrosContextType | undefined>(undefined);

export const useMacros = () => {
  const context = useContext(MacrosContext);
  if (context === undefined) {
    throw new Error('useMacros must be used within a MacrosProvider');
  }
  return context;
};

const DEFAULT_TARGETS: Targets = {
  calories: 2000,
  protein: 150,
  carbs: 200,
  fat: 65,
};

const DEFAULT_MEALS: Meals = {
  breakfast: [],
  lunch: [],
  dinner: [],
  snacks: [],
};

const DEFAULT_MEAL_METADATA: MealMetadata = {
  breakfast: { name: 'Café da Manhã', color: '#4ADE80' }, // theme.colors.protein
  lunch: { name: 'Almoço', color: '#60A5FA' },             // theme.colors.carbs
  dinner: { name: 'Jantar', color: '#8FAEEB' },            // theme.colors.secondary
  snacks: { name: 'Lanches', color: '#FBBF24' },           // theme.colors.fat
};

interface Props {
  children: ReactNode;
}

export const MacrosProvider: React.FC<Props> = ({ children }) => {
  const [targets, setTargetsState] = useState<Targets>(DEFAULT_TARGETS);
  const [meals, setMeals] = useState<Meals>(DEFAULT_MEALS);
  const [customFoods, setCustomFoods] = useState<Food[]>([]);
  const [customMeals, setCustomMeals] = useState<CustomMeal[]>([]);
  const [mealMetadata, setMealMetadata] = useState<MealMetadata>(DEFAULT_MEAL_METADATA);
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    loadData();
  }, [currentDate]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const storedFoods = await AsyncStorage.getItem('custom_foods');
      if (storedFoods) setCustomFoods(JSON.parse(storedFoods));

      const storedMealsLib = await AsyncStorage.getItem('custom_meals_lib');
      if (storedMealsLib) setCustomMeals(JSON.parse(storedMealsLib));

      const storedTargets = await AsyncStorage.getItem('user_targets');
      if (storedTargets) setTargetsState(JSON.parse(storedTargets));

      const dailyData = await AsyncStorage.getItem(`daily_${currentDate}`);
      if (dailyData) {
        setMeals(JSON.parse(dailyData));
      } else {
        setMeals(DEFAULT_MEALS);
      }

      const storedMeta = await AsyncStorage.getItem('meal_metadata');
      if (storedMeta) setMealMetadata(JSON.parse(storedMeta));
    } catch (e) {
      console.error('Failed to load data', e);
    }
    setIsLoading(false);
  };

  const saveData = async (newMeals: Meals) => {
    setMeals(newMeals);
    try {
      await AsyncStorage.setItem(`daily_${currentDate}`, JSON.stringify(newMeals));
    } catch (e) {
      console.error('Failed to save data', e);
    }
  };

  const setTargets = async (newTargets: Targets) => {
    setTargetsState(newTargets);
    try {
      await AsyncStorage.setItem('user_targets', JSON.stringify(newTargets));
    } catch (e) {
      console.error('Failed to save targets', e);
    }
  };

  const updateMealMetadata = async (key: MealKey, info: MealInfo) => {
    const newMeta = { ...mealMetadata, [key]: info };
    setMealMetadata(newMeta);
    try {
      await AsyncStorage.setItem('meal_metadata', JSON.stringify(newMeta));
    } catch (e) {
      console.error('Failed to save meal metadata', e);
    }
  };

  const addFoodToMeal = (mealKey: MealKey, food: Food, amountGrams: number) => {
    const multiplier = amountGrams / 100;
    const eatenFood: EatenFood = {
      id: Date.now().toString(),
      ...food,
      amountGrams,
      calories: Math.round(food.calories * multiplier),
      protein:  Math.round(food.protein  * multiplier),
      carbs:    Math.round(food.carbs    * multiplier),
      fat:      Math.round(food.fat      * multiplier),
    };
    const newMeals: Meals = {
      ...meals,
      [mealKey]: [...meals[mealKey], eatenFood],
    };
    saveData(newMeals);
  };

  const removeFoodFromMeal = (mealKey: MealKey, eatenFoodId: string) => {
    const newMeals: Meals = {
      ...meals,
      [mealKey]: meals[mealKey].filter(f => f.id !== eatenFoodId),
    };
    saveData(newMeals);
  };

  const updateFoodInMeal = (mealKey: MealKey, eatenFoodId: string, newAmountGrams: number) => {
    const newMeals: Meals = {
      ...meals,
      [mealKey]: meals[mealKey].map(f => {
        if (f.id !== eatenFoodId) return f;
        const multiplier = newAmountGrams / 100;
        const baseMultiplier = 100 / f.amountGrams;
        return {
          ...f,
          amountGrams: newAmountGrams,
          calories: Math.round(f.calories * baseMultiplier * multiplier),
          protein:  Math.round(f.protein  * baseMultiplier * multiplier),
          carbs:    Math.round(f.carbs    * baseMultiplier * multiplier),
          fat:      Math.round(f.fat      * baseMultiplier * multiplier),
        };
      }),
    };
    saveData(newMeals);
  };

  const addCustomFood = async (food: Omit<Food, 'id'>) => {
    const newFood: Food = { ...food, id: Date.now().toString() };
    const newFoodsList = [...customFoods, newFood];
    setCustomFoods(newFoodsList);
    try {
      await AsyncStorage.setItem('custom_foods', JSON.stringify(newFoodsList));
    } catch (e) {
      console.error('Failed to save custom food', e);
    }
  };

  const updateCustomFood = async (id: string, food: Omit<Food, 'id'>) => {
    const newFoodsList = customFoods.map(f => f.id === id ? { ...food, id } : f);
    setCustomFoods(newFoodsList);
    try {
      await AsyncStorage.setItem('custom_foods', JSON.stringify(newFoodsList));
    } catch (e) {
      console.error('Failed to update custom food', e);
    }
  };

  const deleteCustomFood = async (id: string) => {
    const newFoodsList = customFoods.filter(f => f.id !== id);
    setCustomFoods(newFoodsList);
    try {
      await AsyncStorage.setItem('custom_foods', JSON.stringify(newFoodsList));
    } catch (e) {
      console.error('Failed to delete custom food', e);
    }
  };

  const saveMealsLib = async (list: CustomMeal[]) => {
    setCustomMeals(list);
    try {
      await AsyncStorage.setItem('custom_meals_lib', JSON.stringify(list));
    } catch (e) {
      console.error('Failed to save meals lib', e);
    }
  };

  const addCustomMeal = async (meal: Omit<CustomMeal, 'id'>) => {
    const newMeal: CustomMeal = { ...meal, id: Date.now().toString() };
    await saveMealsLib([...customMeals, newMeal]);
  };

  const updateCustomMeal = async (id: string, meal: Omit<CustomMeal, 'id'>) => {
    const updated = customMeals.map(m => m.id === id ? { ...meal, id } : m);
    await saveMealsLib(updated);
  };

  const deleteCustomMeal = async (id: string) => {
    await saveMealsLib(customMeals.filter(m => m.id !== id));
  };

  return (
    <MacrosContext.Provider
      value={{
        targets,
        setTargets,
        meals,
        customFoods,
        customMeals,
        addFoodToMeal,
        removeFoodFromMeal,
        updateFoodInMeal,
        addCustomFood,
        updateCustomFood,
        deleteCustomFood,
        addCustomMeal,
        updateCustomMeal,
        deleteCustomMeal,
        mealMetadata,
        updateMealMetadata,
        isLoading,
      }}
    >
      {children}
    </MacrosContext.Provider>
  );
};
