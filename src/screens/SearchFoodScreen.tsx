import {
  NavigationProp,
  RouteProp,
  useNavigation,
} from "@react-navigation/native";
import { CameraView, useCameraPermissions } from "expo-camera";
import {
  Apple,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Droplet,
  Drumstick,
  Filter,
  FlameKindling,
  Globe,
  Info,
  Leaf,
  Library,
  Minus,
  Pencil,
  Plus,
  Salad,
  ScanBarcode,
  Search,
  Star,
  Tag,
  Trash2,
  UtensilsCrossed,
  Wheat,
  X,
  Zap,
} from "lucide-react-native";
import React, { useEffect, useState, useCallback } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Platform,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { RootStackParamList } from "../../App";
import {
  CustomMeal,
  Food,
  MealIngredient,
  MealKey,
  useMacros,
} from "../context/MacrosContext";
import { useTheme } from "../context/ThemeContext";
import { useAnimatedKeyboard } from "../hooks/useAnimatedKeyboard";
import { FOOD_CATEGORIES, staticFoodDatabase } from "../services/foodDatabase";
import { errorMessage, searchOpenFoodFacts } from "../services/openFoodFacts";
import { getDominantColor } from "../utils/foodUtils";
import { SettingsService } from "../database/services/SettingsService";
import { getLocalDateString } from "../utils/dateUtils";

import { DiaryService } from "../database/services/DiaryService";

type SearchFoodScreenRouteProp = RouteProp<RootStackParamList, "Search">;

const CATEGORY_ICONS: any = {
  all: Zap,
  protein: Drumstick,
  carbs: Wheat,
  fats: Droplet,
  fruit: Apple,
  veg: Leaf,
};

// ─────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────
function calcFromMacros(protein: number, carbs: number, fat: number) {
  return Math.ceil(protein * 4 + carbs * 4 + fat * 9);
}

function MacroBadge({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        badge.wrap,
        {
          backgroundColor: color + "22",
          borderColor: theme.colors.borderLight,
          borderWidth: 0.5,
        },
      ]}
    >
      <Text style={[badge.text, { color }]}>
        {label} {Math.ceil(value)}g
      </Text>
    </View>
  );
}

const badge = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    marginRight: 5,
  },
  text: { fontSize: 10, fontWeight: "700" },
});

// ─────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────
type MainTab = "foods" | "meals";

// ─────────────────── Subcomponents (Memoized for performance) ───────────────────

const FoodItem = React.memo(({ 
  item, 
  onPress, 
  onFavorite, 
  onEdit, 
  onDelete, 
  isCustom,
  theme,
  styles 
}: { 
  item: Food; 
  onPress: (f: Food) => void;
  onFavorite: (f: Food) => void;
  onEdit: (f: Food) => void;
  onDelete: (f: Food) => void;
  isCustom: boolean;
  theme: any;
  styles: any;
}) => {
  const isApi = item.id?.startsWith("off-");
  const dominantColor = getDominantColor(item);
  const isFav = isCustom; // Simplification for favorited foods (custom foods lib)

  return (
    <TouchableOpacity
      style={[
        styles.foodCard,
        { borderLeftColor: dominantColor, borderLeftWidth: 4 },
      ]}
      onPress={() => onPress(item)}
      activeOpacity={0.75}
    >
      <View style={styles.foodCardContent}>
        <View
          style={[
            styles.foodIconBg,
            isApi && { backgroundColor: theme.colors.surfaceElevated },
          ]}
        >
          {isApi ? (
            <Globe
              size={16}
              color={theme.colors.textMuted}
              strokeWidth={2.5}
            />
          ) : (
            <Apple size={16} color={theme.colors.primary} strokeWidth={2.5} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.foodName}>{item.name}</Text>
          <Text style={styles.foodSub}>
            {item.servingSize || 100}
            {item.servingUnit || "g"} •{" "}
            {Math.ceil((item.calories * (item.servingSize || 100)) / 100)}{" "}
            kcal
          </Text>
          <View style={styles.macroBadgeRow}>
            <MacroBadge
              label="P"
              value={Math.ceil(
                (item.protein * (item.servingSize || 100)) / 100,
              )}
              color={theme.colors.protein}
            />
            <MacroBadge
              label="C"
              value={Math.ceil(
                (item.carbs * (item.servingSize || 100)) / 100,
              )}
              color={theme.colors.carbs}
            />
            <MacroBadge
              label="G"
              value={Math.ceil((item.fat * (item.servingSize || 100)) / 100)}
              color={theme.colors.fat}
            />
          </View>
        </View>
        <View style={styles.foodActions}>
          {!isCustom && (
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => onFavorite(item)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Star
                size={16}
                color={isFav ? theme.colors.fat : theme.colors.textMuted}
                fill={isFav ? theme.colors.fat : "transparent"}
              />
            </TouchableOpacity>
          )}
          {isCustom && (
            <>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => onEdit(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Pencil
                  size={14}
                  color={theme.colors.textMuted}
                  strokeWidth={2}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.iconBtn,
                  { backgroundColor: theme.colors.error + "22" },
                ]}
                onPress={() => onDelete(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Trash2
                  size={14}
                  color={theme.colors.error}
                  strokeWidth={2}
                />
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            style={styles.quickAddBtn}
            onPress={() => onPress(item)}
          >
            <Plus size={18} color={theme.colors.primary} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const MealItem = React.memo(({
  item,
  onPress,
  onEdit,
  onDelete,
  theme,
  styles
}: {
  item: CustomMeal;
  onPress: (m: CustomMeal) => void;
  onEdit: (m: CustomMeal) => void;
  onDelete: (m: CustomMeal) => void;
  theme: any;
  styles: any;
}) => (
  <TouchableOpacity
    style={styles.mealCard}
    onPress={() => onPress(item)}
    activeOpacity={0.7}
  >
    <View style={styles.mealCardHeader}>
      <View style={styles.mealIconBg}>
        <Salad size={16} color={theme.colors.secondary} strokeWidth={2.5} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.foodName}>{item.name}</Text>
        <Text style={styles.foodSub}>
          {item.totalGrams}g • {item.totalCalories} kcal
        </Text>
        <View style={styles.macroBadgeRow}>
          <MacroBadge
            label="P"
            value={item.totalProtein}
            color={theme.colors.protein}
          />
          <MacroBadge
            label="C"
            value={item.totalCarbs}
            color={theme.colors.carbs}
          />
          <MacroBadge
            label="G"
            value={item.totalFat}
            color={theme.colors.fat}
          />
        </View>
      </View>
      <View style={styles.foodActions}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => onEdit(item)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Pencil size={14} color={theme.colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.iconBtn,
            { backgroundColor: theme.colors.error + "22" },
          ]}
          onPress={() => onDelete(item)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Trash2 size={14} color={theme.colors.error} strokeWidth={2} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickAddBtn}
          onPress={() => onPress(item)}
        >
          <Plus size={18} color={theme.colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
    {item.ingredients.length > 0 && (
      <View style={styles.mealIngList}>
        {item.ingredients.map((ing, i) => (
          <Text key={i} style={styles.mealIngItem}>
            • {ing.foodName} — {ing.amountGrams}g
          </Text>
        ))}
      </View>
    )}
  </TouchableOpacity>
));

export default function SearchFoodScreen({
  route,
}: {
  route?: SearchFoodScreenRouteProp;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardPadding = useAnimatedKeyboard();
  const styles = getStyles(theme);
  const {
    customFoods,
    customMeals,
    mealMetadata,
    addFoodToMeal,
    addMultipleFoodsToMeal,
    addCustomMeal,
    updateCustomMeal,
    deleteCustomMeal,
    updateCustomFood,
    deleteCustomFood,
    addCustomFood,
    showAlert,
    addCustomMealToDaily,
  } = useMacros();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const isTab = (route as any)?.name === "Library";
  const initialMealKey = (route?.params?.mealKey || "breakfast") as MealKey;
  const [currentMealKey, setCurrentMealKey] = useState<MealKey>(initialMealKey);

  useEffect(() => {
    if (route?.params?.mealKey) {
      setCurrentMealKey(route.params.mealKey as MealKey);
    }
  }, [route?.params?.mealKey]);

  const [mainTab, setMainTab] = useState<MainTab>("foods");

  const [query, setQuery] = useState("");
  const [selectedFood, setSelectedFood] = useState<Food | null>(null);
  const [gramAmount, setGramAmount] = useState("100");
  const [editingFood, setEditingFood] = useState<Food | null>(null);

  // ── Scanner State ──
  const [isScanning, setIsScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  // ── Meal builder state ──
  const [mealBuilderOpen, setMealBuilderOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<CustomMeal | null>(null);
  const [mealName, setMealName] = useState("");
  const [ingredients, setIngredients] = useState<MealIngredient[]>([]);
  const [ingFoodSearch, setIngFoodSearch] = useState("");
  const [addingIngredient, setAddingIngredient] = useState<Food | null>(null);
  const [ingGrams, setIngGrams] = useState("100");
  const [ingApiResults, setIngApiResults] = useState<Food[]>([]);
  const [isSearchingIngApi, setIsSearchingIngApi] = useState(false);
  const [selectedMealForAdd, setSelectedMealForAdd] =
    useState<CustomMeal | null>(null);
  const [ingActiveCategory, setIngActiveCategory] = useState("all");

  // ── Food creator state ──
  const [foodCreatorOpen, setFoodCreatorOpen] = useState(false);
  const [newFoodName, setNewFoodName] = useState("");
  const [newFoodProtein, setNewFoodProtein] = useState("");
  const [newFoodCarbs, setNewFoodCarbs] = useState("");
  const [newFoodFat, setNewFoodFat] = useState("");
  const [newFoodNameFocused, setNewFoodNameFocused] = useState(false);
  const [newFoodBaseAmount, setNewFoodBaseAmount] = useState("100");
  const [newFoodBaseUnit, setNewFoodBaseUnit] = useState("g");

  const [apiResults, setApiResults] = useState<Food[]>([]);
  const [isSearchingApi, setIsSearchingApi] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // ── Copy from previous day state ──
  interface CopyDayEntry {
    dateKey: string;
    label: string;
    foods: Array<{ name: string; amountGrams: number; calories: number; protein: number; carbs: number; fat: number; servingUnit?: string }>;
    totalCalories: number;
  }
  const [copyDayModalOpen, setCopyDayModalOpen] = useState(false);
  const [copyDayHistory, setCopyDayHistory] = useState<CopyDayEntry[]>([]);
  const [copyDayLoading, setCopyDayLoading] = useState(false);
  const [copyDaySelected, setCopyDaySelected] = useState<CopyDayEntry | null>(null);

  // ── Scanner history states ──
  const [scanHistory, setScanHistory] = useState<Food[]>([]);
  const [isScannedCardOpen, setIsScannedCardOpen] = useState(false);
  const [scannedProduct, setScannedProduct] = useState<Food | null>(null);
  const [isScanningLoading, setIsScanningLoading] = useState(false);
  const [copyModalTab, setCopyModalTab] = useState<"meals" | "scanned">("meals");

  // Load scanner history on mount
  useEffect(() => {
    const loadScanHistory = async () => {
      try {
        const stored = await SettingsService.getSetting("barcode_scan_history");
        if (stored) {
          setScanHistory(JSON.parse(stored));
        }
      } catch (e) {
        console.error("Failed to load scan history", e);
      }
    };
    loadScanHistory();
  }, []);

  const addToScanHistory = async (food: Food) => {
    try {
      // Use previous state functional update to ensure we don't use stale scanHistory closure
      setScanHistory((prevHistory) => {
        const filtered = prevHistory.filter((item) => item.id !== food.id && item.name !== food.name);
        const updated = [food, ...filtered].slice(0, 20); // Limit to 20 items
        SettingsService.setSetting("barcode_scan_history", JSON.stringify(updated)).catch((err) => {
          console.error("Failed to save scan history", err);
        });
        return updated;
      });
    } catch (e) {
      console.error("Failed to save scan history", e);
    }
  };

  const clearScanHistory = async () => {
    try {
      setScanHistory([]);
      await SettingsService.deleteSetting("barcode_scan_history");
    } catch (e) {
      console.error("Failed to clear scan history", e);
    }
  };

  // Sort mode for local library
  type SortMode = "default" | "alpha" | "calories" | "protein";
  const [sortMode, setSortMode] = useState<SortMode>("default");

  useEffect(() => {
    if (route?.params?.preSelectedFood) {
      setSelectedFood(route.params.preSelectedFood);
      setGramAmount("100");
    }
  }, [route?.params?.preSelectedFood]);

  useEffect(() => {
    const controller = new AbortController();
    const delayDebounceFn = setTimeout(async () => {
      if (query.trim().length >= 3) {
        setIsSearchingApi(true);
        setSearchError(null);
        const { results, error } = await searchOpenFoodFacts(
          query,
          controller.signal,
        );
        setApiResults(results);
        if (error) setSearchError(errorMessage(error));
        setIsSearchingApi(false);
      } else {
        setApiResults([]);
        setSearchError(null);
      }
    }, 500);
    return () => {
      clearTimeout(delayDebounceFn);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const delayDebounceFn = setTimeout(async () => {
      if (ingFoodSearch.trim().length >= 3) {
        setIsSearchingIngApi(true);
        const { results } = await searchOpenFoodFacts(
          ingFoodSearch,
          controller.signal,
        );
        setIngApiResults(results);
        setIsSearchingIngApi(false);
      } else {
        setIngApiResults([]);
      }
    }, 500);

    return () => {
      clearTimeout(delayDebounceFn);
      controller.abort();
    };
  }, [ingFoodSearch]);

  const filteredFoods = [
    ...customFoods,
    ...staticFoodDatabase.filter(
      (f) => !customFoods.some((cf) => cf.name === f.name),
    ),
  ].filter((f) => {
    const matchesQuery = f.name.toLowerCase().includes(query.toLowerCase());
    const matchesCategory =
      activeCategory === "all" || (f as any).category === activeCategory;
    return matchesQuery && matchesCategory;
  });

  // Apply sort to local library results
  const sortedFoods = [...filteredFoods].sort((a, b) => {
    if (sortMode === "alpha") return a.name.localeCompare(b.name, "pt-BR");
    if (sortMode === "calories") {
      const aVal = (a.calories * (a.servingSize || 100)) / 100;
      const bVal = (b.calories * (b.servingSize || 100)) / 100;
      return bVal - aVal;
    }
    if (sortMode === "protein") {
      const aVal = (a.protein * (a.servingSize || 100)) / 100;
      const bVal = (b.protein * (b.servingSize || 100)) / 100;
      return bVal - aVal;
    }
    return 0; // 'default': custom foods first (already at top from filteredFoods)
  });

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (isScannedCardOpen || isScanningLoading) return;

    setIsScanningLoading(true);
    const { searchByBarcode } = await import("../services/openFoodFacts");
    const result = await searchByBarcode(data);
    setIsScanningLoading(false);

    if (result) {
      setScannedProduct(result);
      setIsScannedCardOpen(true);
      await addToScanHistory(result);
    } else {
      showAlert(
        "Não encontrado",
        "Este código de barras não foi encontrado no banco de dados.",
        "warning",
      );
    }
  };

  // ─────────────────── Food Tab ───────────────────
  const openAddFood = (food: Food) => {
    setSelectedFood(food);
    setGramAmount(food.servingSize ? String(food.servingSize) : "100");
  };

  const confirmAddFood = () => {
    if (!selectedFood) return;
    const amount = parseInt(gramAmount, 10);
    if (isNaN(amount) || amount <= 0) return;
    addFoodToMeal(currentMealKey, selectedFood, amount);
    setSelectedFood(null);
    navigation.goBack();
  };

  const toggleFavorite = (food: Food) => {
    const isFavorite = customFoods.some((f) => f.name === food.name);
    if (isFavorite) {
      const existing = customFoods.find((f) => f.name === food.name);
      if (existing?.id) deleteCustomFood(existing.id);
    } else {
      addCustomFood({
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        image: food.image,
        servingSize: food.servingSize,
        servingUnit: food.servingUnit,
      });
    }
  };

  const openEditFood = (food: Food) => setEditingFood(food);

  const confirmDeleteFood = (food: Food) => {
    showAlert(
      "Excluir Alimento",
      `Deseja excluir "${food.name}" da sua biblioteca?`,
      "confirm",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => deleteCustomFood(food.id!),
        },
      ],
    );
  };

  const preview = selectedFood
    ? {
        calories: Math.ceil(
          (selectedFood.calories * (parseFloat(gramAmount) || 0)) / 100,
        ),
        protein: Math.ceil(
          (selectedFood.protein * (parseFloat(gramAmount) || 0)) / 100,
        ),
        carbs: Math.ceil(
          (selectedFood.carbs * (parseFloat(gramAmount) || 0)) / 100,
        ),
        fat: Math.ceil(
          (selectedFood.fat * (parseFloat(gramAmount) || 0)) / 100,
        ),
      }
    : null;

  // ─────────────────── Food Creator ───────────────────
  const openCreateFood = () => {
    setNewFoodName("");
    setNewFoodProtein("");
    setNewFoodCarbs("");
    setNewFoodFat("");
    setNewFoodBaseAmount("100");
    setNewFoodBaseUnit("g");
    setFoodCreatorOpen(true);
  };

  const handleSaveNewFood = async () => {
    if (!newFoodName.trim()) {
      showAlert(
        "Nome obrigatório",
        "Dê um nome para o seu alimento.",
        "warning",
      );
      return;
    }
    const protein = parseFloat(newFoodProtein) || 0;
    const carbs = parseFloat(newFoodCarbs) || 0;
    const fat = parseFloat(newFoodFat) || 0;
    const amount = parseFloat(newFoodBaseAmount) || 100;
    const ratio = 100 / amount;

    await addCustomFood({
      name: newFoodName.trim(),
      protein: Math.ceil(protein * ratio),
      carbs: Math.ceil(carbs * ratio),
      fat: Math.ceil(fat * ratio),
      calories: Math.ceil(calcFromMacros(protein, carbs, fat) * ratio),
      servingSize: amount,
      servingUnit: newFoodBaseUnit,
    });

    setFoodCreatorOpen(false);
    showAlert(
      "✅ Pronto!",
      `"${newFoodName.trim()}" foi salvo na sua biblioteca.`,
      "success",
    );
  };

  const newFoodAutoCals = calcFromMacros(
    parseFloat(newFoodProtein) || 0,
    parseFloat(newFoodCarbs) || 0,
    parseFloat(newFoodFat) || 0,
  );

  // ─────────────────── Meal Builder ───────────────────
  const openCreateMeal = () => {
    setEditingMeal(null);
    setMealName("");
    setIngredients([]);
    setIngFoodSearch("");
    setIngActiveCategory("all");
    setMealBuilderOpen(true);
  };

  const openEditMeal = (meal: CustomMeal) => {
    setEditingMeal(meal);
    setMealName(meal.name);
    setIngredients([...meal.ingredients]);
    setIngFoodSearch("");
    setIngActiveCategory("all");
    setMealBuilderOpen(true);
  };

  const mealTotals = ingredients.reduce(
    (acc, ing) => ({
      calories:
        acc.calories + Math.ceil((ing.caloriesPer100 * ing.amountGrams) / 100),
      protein:
        acc.protein + Math.ceil((ing.proteinPer100 * ing.amountGrams) / 100),
      carbs: acc.carbs + Math.ceil((ing.carbsPer100 * ing.amountGrams) / 100),
      fat: acc.fat + Math.ceil((ing.fatPer100 * ing.amountGrams) / 100),
      grams: acc.grams + ing.amountGrams,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, grams: 0 },
  );

  const saveMeal = async () => {
    if (!mealName.trim()) {
      showAlert("Nome obrigatório", "Dê um nome para a refeição.", "warning");
      return;
    }
    if (ingredients.length === 0) {
      showAlert(
        "Sem ingredientes",
        "Adicione ao menos um alimento à refeição.",
        "warning",
      );
      return;
    }
    const payload = {
      name: mealName.trim(),
      ingredients,
      totalCalories: mealTotals.calories,
      totalProtein: mealTotals.protein,
      totalCarbs: mealTotals.carbs,
      totalFat: mealTotals.fat,
      totalGrams: mealTotals.grams,
    };
    if (editingMeal) {
      await updateCustomMeal(editingMeal.id, payload);
    } else {
      await addCustomMeal(payload);
    }
    setMealBuilderOpen(false);
  };

  const confirmDeleteMeal = (meal: CustomMeal) => {
    showAlert("Excluir Refeição", `Deseja excluir "${meal.name}"?`, "confirm", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: () => deleteCustomMeal(meal.id),
      },
    ]);
  };

  const openAddIngredient = (food: Food) => {
    setAddingIngredient(food);
    setIngGrams(food.servingSize ? String(food.servingSize) : "100");
  };

  const confirmAddIngredient = () => {
    if (!addingIngredient) return;
    const grams = parseInt(ingGrams, 10);
    if (isNaN(grams) || grams <= 0) return;
    setIngredients((prev) => [
      ...prev,
      {
        foodId: addingIngredient.id || "",
        foodName: addingIngredient.name,
        amountGrams: grams,
        caloriesPer100: addingIngredient.calories,
        proteinPer100: addingIngredient.protein,
        carbsPer100: addingIngredient.carbs,
        fatPer100: addingIngredient.fat,
      },
    ]);
    setAddingIngredient(null);
  };

  const removeIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  // ─────────────────── Copy from previous day ───────────────────
  const WEEK_LABELS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  const openCopyDayModal = async () => {
    if (!currentMealKey || isTab) return;
    setCopyModalTab("meals");
    setCopyDayModalOpen(true);
    setCopyDayLoading(true);
    setCopyDaySelected(null);
    setCopyDayHistory([]);

    const entries: CopyDayEntry[] = [];
    const today = new Date();

    for (let i = 1; i <= 14; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateKey = getLocalDateString(d);

      try {
        const dailyLog = await DiaryService.getDailyLog(dateKey);
        if (!dailyLog) continue;
        
        // Find foods for this specific meal category
        const mealFoods = dailyLog.eatenFoods.filter(ef => ef.mealCategoryId === currentMealKey);
        if (mealFoods.length === 0) continue;

        const foods = mealFoods.map((f: any) => ({
          name: f.foodName,
          amountGrams: f.amountGrams || 100,
          calories: Math.ceil((f.caloriesPer100 * f.amountGrams) / 100),
          protein: (f.proteinPer100 * f.amountGrams) / 100,
          carbs: (f.carbsPer100 * f.amountGrams) / 100,
          fat: (f.fatPer100 * f.amountGrams) / 100,
          servingUnit: f.servingUnit,
        }));

        const totalCalories = foods.reduce((s, f) => s + f.calories, 0);
        const weekday = WEEK_LABELS_SHORT[d.getDay()];
        const label = `${weekday}, ${d.getDate()}/${d.getMonth() + 1}`;

        entries.push({ dateKey, label, foods, totalCalories });
      } catch {
        // skip corrupted entries
      }
    }

    setCopyDayHistory(entries);
    setCopyDayLoading(false);
  };

  const confirmCopyDay = () => {
    if (!copyDaySelected || !currentMealKey) return;

    // Build the full list first, then add in a single batch to avoid
    // the closure-stale-state bug that happens with forEach + addFoodToMeal.
    const items = copyDaySelected.foods.map((f) => ({
      food: {
        name: f.name,
        // The stored values are already per-portion (not per 100g), so convert back.
        calories: f.amountGrams ? Math.round((f.calories / f.amountGrams) * 100) : f.calories,
        protein:  f.amountGrams ? Math.round((f.protein  / f.amountGrams) * 100) : f.protein,
        carbs:    f.amountGrams ? Math.round((f.carbs    / f.amountGrams) * 100) : f.carbs,
        fat:      f.amountGrams ? Math.round((f.fat      / f.amountGrams) * 100) : f.fat,
        servingUnit: f.servingUnit,
      } as import("../context/MacrosContext").Food,
      amountGrams: f.amountGrams,
    }));

    addMultipleFoodsToMeal(currentMealKey, items);
    setCopyDayModalOpen(false);
    navigation.goBack();
  };

  const ingSearch = ingFoodSearch.toLowerCase();
  const ingFilteredFoods = [
    ...customFoods,
    ...staticFoodDatabase.filter(
      (f) => !customFoods.some((cf) => cf.name === f.name),
    ),
  ].filter((f) => {
    const matchesSearch = f.name.toLowerCase().includes(ingSearch);
    if (!matchesSearch) return false;
    if (ingActiveCategory === "all") return true;
    return (f as any).category === ingActiveCategory;
  });

  // ─────────────────── Render ───────────────────

  const renderFoodItem = useCallback(({ item }: { item: Food }) => (
    <FoodItem 
      item={item}
      onPress={openAddFood}
      onFavorite={toggleFavorite}
      onEdit={openEditFood}
      onDelete={confirmDeleteFood}
      isCustom={customFoods.some((f) => f.id === item.id)}
      theme={theme}
      styles={styles}
    />
  ), [customFoods, theme, styles]);

  const renderMealItem = useCallback(({ item }: { item: CustomMeal }) => (
    <MealItem 
      item={item}
      onPress={setSelectedMealForAdd}
      onEdit={openEditMeal}
      onDelete={confirmDeleteMeal}
      theme={theme}
      styles={styles}
    />
  ), [theme, styles]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={theme.colors.background}
      />

      {/* ── Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Biblioteca</Text>
          <Text style={styles.headerSub}>Encontre ou crie alimentos</Text>
        </View>
        <View style={styles.headerIcon}>
          <Library size={22} color={theme.colors.primary} strokeWidth={2} />
        </View>
      </View>

      {/* Main Tabs */}
      <View style={styles.mainTabRow}>
        <TouchableOpacity
          style={[styles.mainTab, mainTab === "foods" && styles.mainTabActive]}
          onPress={() => setMainTab("foods")}
        >
          <Apple
            size={15}
            color={mainTab === "foods" ? "#fff" : theme.colors.textMuted}
            strokeWidth={2.5}
          />
          <Text
            style={[
              styles.mainTabText,
              mainTab === "foods" && styles.mainTabTextActive,
            ]}
          >
            Alimentos
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.mainTab, mainTab === "meals" && styles.mainTabActive]}
          onPress={() => setMainTab("meals")}
        >
          <UtensilsCrossed
            size={15}
            color={mainTab === "meals" ? "#fff" : theme.colors.textMuted}
            strokeWidth={2.5}
          />
          <Text
            style={[
              styles.mainTabText,
              mainTab === "meals" && styles.mainTabTextActive,
            ]}
          >
            Refeições
          </Text>
        </TouchableOpacity>
      </View>

      {mainTab === "foods" ? (
        <>
          {/* Search Bar */}
          <View style={styles.searchBar}>
            <Search size={16} color={theme.colors.textMuted} strokeWidth={2} />
            <TextInput
              style={styles.searchInput}
              placeholder="Pesquisar um alimento..."
              placeholderTextColor={theme.colors.textMuted}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
            />
            {query.length > 0 ? (
              <TouchableOpacity onPress={() => setQuery("")}>
                <X size={16} color={theme.colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={async () => {
                  if (!permission?.granted) await requestPermission();
                  setIsScanning(true);
                }}
              >
                <ScanBarcode
                  size={18}
                  color={theme.colors.textMuted}
                  strokeWidth={2}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Copy from previous day button — only shown when adding to a real meal (not Library tab) */}
          {!isTab && (
            <TouchableOpacity
              style={styles.copyDayBtn}
              onPress={openCopyDayModal}
              activeOpacity={0.75}
            >
              <Clock size={14} color={theme.colors.primary} strokeWidth={2.5} />
              <Text style={styles.copyDayBtnText}>Copiar de dia anterior</Text>
              <ChevronRight size={14} color={theme.colors.primary} strokeWidth={2} />
            </TouchableOpacity>
          )}

          {/* Scanner Modal */}
          <Modal
            visible={isScanning}
            animationType="slide"
            onRequestClose={() => {
              setIsScanning(false);
              setIsScannedCardOpen(false);
              setScannedProduct(null);
            }}
          >
            <View style={{ flex: 1, backgroundColor: "#000" }}>
              {permission?.granted ? (
                <View style={{ flex: 1 }}>
                  <CameraView
                    style={{ ...StyleSheet.absoluteFillObject }}
                    facing="back"
                    onBarcodeScanned={handleBarcodeScanned}
                    barcodeScannerSettings={{
                      barcodeTypes: ["ean13", "ean8", "upc_e", "upc_a"],
                    }}
                  />
                  <SafeAreaView
                    style={{
                      flex: 1,
                      justifyContent: "space-between",
                      padding: 20,
                    }}
                    pointerEvents="box-none"
                  >
                    <TouchableOpacity
                      onPress={() => {
                        setIsScanning(false);
                        setIsScannedCardOpen(false);
                        setScannedProduct(null);
                      }}
                      style={{
                        alignSelf: "flex-start",
                        padding: 10,
                        backgroundColor: "rgba(0,0,0,0.5)",
                        borderRadius: 20,
                      }}
                    >
                      <X size={24} color="#FFF" />
                    </TouchableOpacity>
                    <View
                      style={{
                        alignSelf: "center",
                        borderColor: isScanningLoading ? theme.colors.secondary : theme.colors.primary,
                        borderWidth: 2,
                        width: 250,
                        height: 150,
                        borderRadius: 10,
                        backgroundColor: "rgba(255,255,255,0.1)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      pointerEvents="none"
                    >
                      {isScanningLoading && (
                        <ActivityIndicator size="large" color={theme.colors.secondary} />
                      )}
                    </View>
                    {isScannedCardOpen && scannedProduct ? (
                      <View style={styles.scannedCard}>
                        {/* Header details */}
                        <View style={styles.scannedCardHeader}>
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={styles.scannedFoodName} numberOfLines={1}>
                              {scannedProduct.name}
                            </Text>
                            <Text style={styles.scannedFoodSub}>
                              {scannedProduct.servingSize || 100}
                              {scannedProduct.servingUnit || "g"} •{" "}
                              {scannedProduct.calories} kcal
                            </Text>
                          </View>
                          {/* Toggle Favorite Star */}
                          <TouchableOpacity
                            style={styles.scannedFavBtn}
                            onPress={() => toggleFavorite(scannedProduct)}
                          >
                            <Star
                              size={20}
                              color={
                                customFoods.some((f) => f.name === scannedProduct.name)
                                  ? theme.colors.fat
                                  : theme.colors.textMuted
                              }
                              fill={
                                customFoods.some((f) => f.name === scannedProduct.name)
                                  ? theme.colors.fat
                                  : "transparent"
                              }
                            />
                          </TouchableOpacity>
                        </View>

                        {/* Macros row */}
                        <View style={styles.scannedMacrosRow}>
                          <View style={styles.scannedMacro}>
                            <Text style={[styles.scannedMacroVal, { color: theme.colors.protein }]}>
                              {Math.ceil(scannedProduct.protein)}g
                            </Text>
                            <Text style={styles.scannedMacroLabel}>Prot</Text>
                          </View>
                          <View style={styles.scannedMacro}>
                            <Text style={[styles.scannedMacroVal, { color: theme.colors.carbs }]}>
                              {Math.ceil(scannedProduct.carbs)}g
                            </Text>
                            <Text style={styles.scannedMacroLabel}>Carb</Text>
                          </View>
                          <View style={styles.scannedMacro}>
                            <Text style={[styles.scannedMacroVal, { color: theme.colors.fat }]}>
                              {Math.ceil(scannedProduct.fat)}g
                            </Text>
                            <Text style={styles.scannedMacroLabel}>Gord</Text>
                          </View>
                        </View>

                        {/* Action buttons */}
                        <View style={styles.scannedActions}>
                          <TouchableOpacity
                            style={[styles.scannedActionBtn, styles.scannedCancelBtn]}
                            onPress={() => {
                              setIsScannedCardOpen(false);
                              setScannedProduct(null);
                            }}
                          >
                            <Text style={styles.scannedCancelText}>Scanear Novamente</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.scannedActionBtn, styles.scannedAddBtn]}
                            onPress={() => {
                              setIsScanning(false);
                              setIsScannedCardOpen(false);
                              openAddFood(scannedProduct);
                            }}
                          >
                            <Plus size={16} color="#fff" strokeWidth={3} />
                            <Text style={styles.scannedAddText}>Adicionar</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <View pointerEvents="none" />
                    )}
                  </SafeAreaView>
                </View>
              ) : (
                <View
                  style={{
                    flex: 1,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 16 }}>
                    Acesso à câmera necessário.
                  </Text>
                  <TouchableOpacity
                    onPress={requestPermission}
                    style={{
                      marginTop: 20,
                      padding: 15,
                      backgroundColor: theme.colors.primary,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ color: "#fff", fontWeight: "bold" }}>
                      Permitir Câmara
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </Modal>

          {/* Category Scroller */}
          {!query && (
            <View style={styles.categoriesWrapper}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoriesList}
              >
                {FOOD_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id] || Zap;
                  const isActive = activeCategory === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.categoryChip,
                        isActive && styles.categoryChipActive,
                      ]}
                      onPress={() => setActiveCategory(cat.id)}
                    >
                      <Icon
                        size={14}
                        color={isActive ? "#fff" : theme.colors.textMuted}
                        strokeWidth={2.5}
                      />
                      <Text
                        style={[
                          styles.categoryLabel,
                          isActive && styles.categoryLabelActive,
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  style={[
                    styles.categoryChip,
                    showFilters && styles.categoryChipActive,
                  ]}
                  onPress={() => setShowFilters(!showFilters)}
                >
                  <Filter
                    size={14}
                    color={showFilters ? "#fff" : theme.colors.textMuted}
                    strokeWidth={2.5}
                  />
                  <Text
                    style={[
                      styles.categoryLabel,
                      showFilters && styles.categoryLabelActive,
                    ]}
                  >
                    Outros filtros
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          )}

          {/* Sort Row */}
          {(!query || filteredFoods.length > 0) && showFilters && (
            <View style={styles.sortRow}>
              {(
                [
                  { id: "default", label: "Meus" },
                  { id: "alpha", label: "A-Z" },
                  { id: "calories", label: "Kcal" },
                  { id: "protein", label: "Prot" },
                ] as const
              ).map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={[
                    styles.sortChip,
                    sortMode === s.id && styles.sortChipActive,
                  ]}
                  onPress={() => setSortMode(s.id)}
                >
                  <Text
                    style={[
                      styles.sortChipText,
                      sortMode === s.id && styles.sortChipTextActive,
                    ]}
                  >
                    {s.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {isSearchingApi && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 10,
                gap: 8,
              }}
            >
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
                Buscando na web...
              </Text>
            </View>
          )}

          {/* API Error UI */}
          {searchError && !isSearchingApi && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{searchError}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  // Force re-trigger the search effect
                  setSearchError(null);
                  setQuery((q) => q + " ");
                  setTimeout(() => setQuery((q) => q.trimEnd()), 50);
                }}
              >
                <Text style={styles.retryText}>Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── Copy Day Modal ── */}
          <Modal
            visible={copyDayModalOpen}
            animationType="slide"
            transparent
            onRequestClose={() => setCopyDayModalOpen(false)}
          >
            <View style={styles.copyModalOverlay}>
              <TouchableOpacity
                style={{ flex: 1 }}
                activeOpacity={1}
                onPress={() => setCopyDayModalOpen(false)}
              />
              <View style={styles.copyModalSheet}>
                <View style={styles.copyModalHandle} />
                <Text style={styles.copyModalTitle}>Copiar e Histórico</Text>
                <Text style={styles.copyModalSub}>
                  Importe refeições completas ou acesse itens escaneados
                </Text>

                <View style={styles.copyTabRow}>
                  <TouchableOpacity
                    style={[styles.copyTab, copyModalTab === "meals" && styles.copyTabActive]}
                    onPress={() => setCopyModalTab("meals")}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.copyTabText, copyModalTab === "meals" && styles.copyTabTextActive]}>
                      Refeições Anteriores
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.copyTab, copyModalTab === "scanned" && styles.copyTabActive]}
                    onPress={() => setCopyModalTab("scanned")}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.copyTabText, copyModalTab === "scanned" && styles.copyTabTextActive]}>
                      Escaneados ({scanHistory.length})
                    </Text>
                  </TouchableOpacity>
                </View>

                {copyModalTab === "meals" ? (
                  copyDayLoading ? (
                    <View style={{ alignItems: "center", paddingVertical: 32 }}>
                      <ActivityIndicator color={theme.colors.primary} />
                      <Text style={{ color: theme.colors.textMuted, marginTop: 10, fontSize: 13 }}>
                        Buscando histórico...
                      </Text>
                    </View>
                  ) : copyDayHistory.length === 0 ? (
                    <View style={{ alignItems: "center", paddingVertical: 32 }}>
                      <Clock size={40} color={theme.colors.borderLight} strokeWidth={1.5} />
                      <Text style={{ color: theme.colors.textMuted, marginTop: 12, fontSize: 14, textAlign: "center" }}>
                        Nenhum registro encontrado{"\n"}nos últimos 14 dias para essa refeição.
                      </Text>
                    </View>
                  ) : (
                    <ScrollView
                      showsVerticalScrollIndicator={false}
                      style={{ maxHeight: 320 }}
                      contentContainerStyle={{ paddingBottom: 8 }}
                    >
                      {copyDayHistory.map((entry) => {
                        const isSelected = copyDaySelected?.dateKey === entry.dateKey;
                        return (
                          <TouchableOpacity
                            key={entry.dateKey}
                            style={[
                              styles.copyDayEntry,
                              isSelected && styles.copyDayEntrySelected,
                            ]}
                            onPress={() => setCopyDaySelected(isSelected ? null : entry)}
                            activeOpacity={0.75}
                          >
                            <View style={styles.copyDayEntryHeader}>
                              <View style={styles.copyDayEntryLeft}>
                                <View style={[
                                  styles.copyDayCheckbox,
                                  isSelected && styles.copyDayCheckboxSelected,
                                ]}>
                                  {isSelected && <Check size={12} color="#fff" strokeWidth={3} />}
                                </View>
                                <Text style={[
                                  styles.copyDayLabel,
                                  isSelected && { color: theme.colors.primary },
                                ]}>
                                  {entry.label}
                                </Text>
                              </View>
                              <Text style={[
                                styles.copyDayKcal,
                                isSelected && { color: theme.colors.primary },
                              ]}>
                                {entry.totalCalories} kcal
                              </Text>
                            </View>
                            <View style={styles.copyDayFoodList}>
                              {entry.foods.map((f, idx) => (
                                <Text key={idx} style={styles.copyDayFoodItem}>
                                  • {f.name} — {f.amountGrams}{f.servingUnit || "g"}
                                </Text>
                              ))}
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )
                ) : (
                  <View style={{ flex: 1, minHeight: 250, maxHeight: 320 }}>
                    {scanHistory.length === 0 ? (
                      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 40 }}>
                        <ScanBarcode size={40} color={theme.colors.borderLight} strokeWidth={1.5} />
                        <Text style={{ color: theme.colors.textMuted, marginTop: 12, fontSize: 14, textAlign: "center" }}>
                          Nenhum alimento escaneado recentemente.
                        </Text>
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.clearHistoryBtn}
                          onPress={() => {
                            showAlert(
                              "Limpar Histórico",
                              "Deseja limpar todo o histórico de escaneamento?",
                              "confirm",
                              [
                                { text: "Cancelar", style: "cancel" },
                                { text: "Limpar", style: "destructive", onPress: clearScanHistory },
                              ]
                            );
                          }}
                          activeOpacity={0.7}
                        >
                          <Trash2 size={13} color={theme.colors.error} />
                          <Text style={styles.clearHistoryText}>Limpar Tudo</Text>
                        </TouchableOpacity>
                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
                          {scanHistory.map((item, idx) => {
                            const isFav = customFoods.some((f) => f.name === item.name);
                            return (
                              <View key={`${item.id}-${idx}`} style={styles.historyItemRow}>
                                <TouchableOpacity
                                  style={{ flex: 1, marginRight: 8 }}
                                  onPress={() => {
                                    setCopyDayModalOpen(false);
                                    openAddFood(item);
                                  }}
                                >
                                  <Text style={styles.historyItemName} numberOfLines={1}>
                                    {item.name}
                                  </Text>
                                  <Text style={styles.historyItemSub}>
                                    {item.servingSize || 100}{item.servingUnit || "g"} • {item.calories} kcal
                                  </Text>
                                </TouchableOpacity>
                                <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
                                  <TouchableOpacity onPress={() => toggleFavorite(item)} style={{ padding: 4 }}>
                                    <Star
                                      size={18}
                                      color={isFav ? theme.colors.fat : theme.colors.textMuted}
                                      fill={isFav ? theme.colors.fat : "transparent"}
                                    />
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={async () => {
                                      setScanHistory((prevHistory) => {
                                        const updated = prevHistory.filter((_, i) => i !== idx);
                                        SettingsService.setSetting("barcode_scan_history", JSON.stringify(updated)).catch((err) => {
                                          console.error("Failed to update scan history", err);
                                        });
                                        return updated;
                                      });
                                    }}
                                    style={{ padding: 4 }}
                                  >
                                    <X size={18} color={theme.colors.textMuted} />
                                  </TouchableOpacity>
                                </View>
                              </View>
                            );
                          })}
                        </ScrollView>
                      </>
                    )}
                  </View>
                )}

                {copyModalTab === "meals" && (
                  <TouchableOpacity
                    style={[
                      styles.copyConfirmBtn,
                      !copyDaySelected && { opacity: 0.4 },
                    ]}
                    onPress={confirmCopyDay}
                    disabled={!copyDaySelected}
                    activeOpacity={0.8}
                  >
                    <Check size={16} color="#fff" strokeWidth={3} />
                    <Text style={styles.copyConfirmText}>
                      {copyDaySelected
                        ? `Copiar ${copyDaySelected.foods.length} item(s)`
                        : "Selecione um dia"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </Modal>

          <FlatList
            data={[...sortedFoods, ...apiResults]}
            keyExtractor={(item, i) => `${item.id}-${i}`}
            renderItem={renderFoodItem}
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.listContent,
              isTab && { paddingBottom: 150 },
            ]}
            showsVerticalScrollIndicator={false}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
            ListHeaderComponent={() => (
              <>
                {query === "" && activeCategory === "all" && scanHistory.length > 0 && (
                  <View style={styles.recentScansContainer}>
                    <Text style={styles.listSection}>ESCANEADOS RECENTEMENTE</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.recentScansList}
                    >
                      {scanHistory.map((item, idx) => {
                        const dominantColor = getDominantColor(item);
                        return (
                          <TouchableOpacity
                            key={`${item.id}-inline-${idx}`}
                            style={[styles.recentScanCard, { borderLeftColor: dominantColor, borderLeftWidth: 3 }]}
                            onPress={() => openAddFood(item)}
                            activeOpacity={0.8}
                          >
                            <View style={{ flex: 1, marginRight: 8 }}>
                              <Text style={styles.recentScanName} numberOfLines={1}>
                                {item.name}
                              </Text>
                              <Text style={styles.recentScanKcal}>
                                {item.calories} kcal
                              </Text>
                            </View>
                            <View style={styles.recentScanAddIcon}>
                              <Plus size={14} color={theme.colors.primary} strokeWidth={2.5} />
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
                {filteredFoods.length > 0 && (
                  <Text style={styles.listSection}>BIBLIOTECA LOCAL</Text>
                )}
              </>
            )}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Apple
                  size={48}
                  color={theme.colors.borderLight}
                  strokeWidth={1.5}
                />
                <Text style={styles.emptyTitle}>
                  Nenhum alimento encontrado
                </Text>
                <Text style={styles.emptySubtitle}>
                  Crie um alimento personalizado abaixo
                </Text>
              </View>
            }
          />

          <View
            style={[
              styles.bottomArea,
              { paddingBottom: insets.bottom + (isTab ? 90 : -8) },
            ]}
          >
            <TouchableOpacity style={styles.createBtn} onPress={openCreateFood}>
              <Plus size={18} color="#fff" strokeWidth={2.5} />
              <Text style={styles.createBtnText}>Criar Alimento</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          {customMeals.length > 0 && (
            <Text style={styles.listSection}>MINHAS REFEIÇÕES</Text>
          )}

          <FlatList
            data={customMeals}
            keyExtractor={(item) => item.id}
            renderItem={renderMealItem}
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.listContent,
              isTab && { paddingBottom: 150 },
            ]}
            showsVerticalScrollIndicator={false}
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <UtensilsCrossed
                  size={48}
                  color={theme.colors.borderLight}
                  strokeWidth={1.5}
                />
                <Text style={styles.emptyTitle}>Nenhuma refeição criada</Text>
                <Text style={styles.emptySubtitle}>
                  Monte sua refeição com alimentos da biblioteca
                </Text>
              </View>
            }
          />

          <View
            style={[
              styles.bottomArea,
              { paddingBottom: insets.bottom + (isTab ? 90 : -8) },
            ]}
          >
            <TouchableOpacity style={styles.createBtn} onPress={openCreateMeal}>
              <Plus size={18} color="#fff" strokeWidth={2.5} />
              <Text style={styles.createBtnText}>Criar Refeição</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* ── Modal: add meal to daily log (Choose where to add) ── */}
      <Modal visible={!!selectedMealForAdd} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setSelectedMealForAdd(null)}
          />
          <Animated.View
            style={[
              styles.modalSheet,
              { maxHeight: "80%", marginBottom: keyboardPadding },
            ]}
          >
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{selectedMealForAdd?.name}</Text>
            <Text style={styles.modalSubtitle}>
              Adicionar esta refeição a qual horário?
            </Text>

            <View style={styles.mealSelectorGrid}>
              {(Object.keys(mealMetadata) as MealKey[]).map((key) => {
                const isActive = currentMealKey === key;
                const info = mealMetadata[key];
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.mealChip,
                      isActive && {
                        backgroundColor: info.color + "25",
                        borderColor: info.color,
                      },
                    ]}
                    onPress={() => setCurrentMealKey(key)}
                  >
                    <Text
                      style={[
                        styles.mealChipText,
                        isActive && { color: info.color },
                      ]}
                    >
                      {info.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.previewRow}>
              {[
                {
                  l: "Kcal",
                  v: selectedMealForAdd?.totalCalories,
                  c: theme.colors.calories,
                },
                {
                  l: "P",
                  v: selectedMealForAdd?.totalProtein,
                  c: theme.colors.protein,
                },
                {
                  l: "C",
                  v: selectedMealForAdd?.totalCarbs,
                  c: theme.colors.carbs,
                },
                {
                  l: "G",
                  v: selectedMealForAdd?.totalFat,
                  c: theme.colors.fat,
                },
              ].map((item) => (
                <View key={item.l} style={styles.previewItem}>
                  <Text style={[styles.previewValue, { color: item.c }]}>
                    {item.v}
                  </Text>
                  <Text style={styles.previewLabel}>{item.l}</Text>
                </View>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSelectedMealForAdd(null)}
              >
                <Text style={styles.cancelTxt}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={() => {
                  if (selectedMealForAdd) {
                    addCustomMealToDaily(currentMealKey, selectedMealForAdd);
                    setSelectedMealForAdd(null);
                    navigation.goBack();
                    showAlert(
                      "Sucesso",
                      `${selectedMealForAdd.name} adicionado ao dia!`,
                      "success",
                    );
                  }
                }}
              >
                <Check size={16} color="#fff" strokeWidth={2.5} />
                <Text style={styles.confirmTxt}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Modal: add food to daily meal ── */}
      <Modal visible={!!selectedFood} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setSelectedFood(null)}
          />
          <Animated.View
            style={[
              styles.modalSheet,
              { maxHeight: "90%", marginBottom: keyboardPadding },
            ]}
          >
            <View style={styles.modalHandle} />
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                <TextInput
                  style={[
                    styles.modalTitle,
                    {
                      flex: 1,
                      marginRight: 10,
                      padding: 0,
                      textAlignVertical: "top",
                    },
                  ]}
                  value={selectedFood?.name || ""}
                  onChangeText={(text) =>
                    setSelectedFood((prev) =>
                      prev ? { ...prev, name: text } : null,
                    )
                  }
                  multiline
                />
                {selectedFood &&
                  !customFoods.some((f) => f.id === selectedFood.id) && (
                    <TouchableOpacity
                      style={{ padding: 5 }}
                      onPress={() => toggleFavorite(selectedFood)}
                    >
                      <Star
                        size={22}
                        color={
                          customFoods.some((f) => f.name === selectedFood?.name)
                            ? theme.colors.fat
                            : theme.colors.textMuted
                        }
                        fill={
                          customFoods.some((f) => f.name === selectedFood?.name)
                            ? theme.colors.fat
                            : "transparent"
                        }
                      />
                    </TouchableOpacity>
                  )}
              </View>
              <Text style={styles.modalSubtitle}>
                Adicionar a qual refeição?
              </Text>
              <View style={styles.mealSelectorGrid}>
                {(Object.keys(mealMetadata) as MealKey[]).map((key) => {
                  const isActive = currentMealKey === key;
                  const info = mealMetadata[key];
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[
                        styles.mealChip,
                        isActive && {
                          backgroundColor: info.color + "25",
                          borderColor: info.color,
                        },
                      ]}
                      onPress={() => setCurrentMealKey(key)}
                    >
                      <Text
                        style={[
                          styles.mealChipText,
                          isActive && { color: info.color },
                        ]}
                      >
                        {info.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.modalSubtitle}>
                {selectedFood?.servingSize
                  ? `Porção padrão: ${selectedFood.servingSize}${selectedFood.servingUnit || "g"}`
                  : "Quantidade desejada"}
              </Text>
              <View style={styles.gramRow}>
                <TextInput
                  style={styles.gramInput}
                  keyboardType="numeric"
                  value={gramAmount}
                  onChangeText={setGramAmount}
                  placeholder="100"
                  placeholderTextColor={theme.colors.textMuted}
                  maxLength={6}
                  autoFocus
                />
                <Text style={styles.gramUnit}>
                  {selectedFood?.servingUnit || "gramas"}
                </Text>
              </View>

              {preview && (
                <View style={styles.previewRow}>
                  {[
                    {
                      l: "Calorias",
                      v: preview.calories,
                      u: "kcal",
                      c: theme.colors.calories,
                    },
                    {
                      l: "Proteína",
                      v: preview.protein,
                      u: "g",
                      c: theme.colors.protein,
                    },
                    {
                      l: "Carb.",
                      v: preview.carbs,
                      u: "g",
                      c: theme.colors.carbs,
                    },
                    {
                      l: "Gordura",
                      v: preview.fat,
                      u: "g",
                      c: theme.colors.fat,
                    },
                  ].map((item) => (
                    <View key={item.l} style={styles.previewItem}>
                      <Text style={[styles.previewValue, { color: item.c }]}>
                        {item.v}
                      </Text>
                      <Text style={styles.previewUnit}>{item.u}</Text>
                      <Text style={styles.previewLabel}>{item.l}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setSelectedFood(null)}
                >
                  <Text style={styles.cancelTxt}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmBtn}
                  onPress={confirmAddFood}
                >
                  <Check size={16} color="#fff" strokeWidth={2.5} />
                  <Text style={styles.confirmTxt}>Adicionar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Modal: edit food in library ── */}
      <EditFoodModal
        food={editingFood}
        onClose={() => setEditingFood(null)}
        onSave={(updated) => {
          if (editingFood?.id) updateCustomFood(editingFood.id, updated);
          setEditingFood(null);
        }}
      />

      {/* ── Modal: Meal Builder ── */}
      <Modal visible={mealBuilderOpen} transparent animationType="slide">
        <View style={styles.mealBuilderOverlay}>
          <Animated.View
            style={[styles.mealBuilderSheet, { marginBottom: keyboardPadding }]}
          >
            {/* Header */}
            <View style={styles.mealBuilderHeader}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setMealBuilderOpen(false)}
              >
                <X
                  size={20}
                  color={theme.colors.textSecondary}
                  strokeWidth={2}
                />
              </TouchableOpacity>
              <Text style={styles.mealBuilderTitle}>
                {editingMeal ? "Editar Refeição" : "Nova Refeição"}
              </Text>
              <TouchableOpacity style={styles.saveMealBtn} onPress={saveMeal}>
                <Check size={18} color="#fff" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            {/* Meal name input */}
            <View style={styles.mealNameRow}>
              <BookOpen
                size={16}
                color={theme.colors.primary}
                strokeWidth={2}
              />
              <TextInput
                style={styles.mealNameInput}
                placeholder="Nome da refeição..."
                placeholderTextColor={theme.colors.textMuted}
                value={mealName}
                onChangeText={setMealName}
              />
            </View>

            {/* Totals preview */}
            {ingredients.length > 0 && (
              <View style={styles.mealTotalsRow}>
                {[
                  {
                    l: "Kcal",
                    v: mealTotals.calories,
                    c: theme.colors.calories,
                  },
                  { l: "Prot", v: mealTotals.protein, c: theme.colors.protein },
                  { l: "Carb", v: mealTotals.carbs, c: theme.colors.carbs },
                  { l: "Gord", v: mealTotals.fat, c: theme.colors.fat },
                ].map((t) => (
                  <View key={t.l} style={styles.mealTotalItem}>
                    <Text style={[styles.mealTotalVal, { color: t.c }]}>
                      {t.v}
                    </Text>
                    <Text style={styles.mealTotalLabel}>{t.l}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Ingredients list */}
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
            >
              {ingredients.length > 0 && (
                <View style={styles.ingSection}>
                  <Text style={styles.listSection}>INGREDIENTES</Text>
                  {ingredients.map((ing, idx) => {
                    const ingCals = Math.round(
                      (ing.caloriesPer100 * ing.amountGrams) / 100,
                    );
                    return (
                      <View key={idx} style={styles.ingRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.ingName}>{ing.foodName}</Text>
                          <Text style={styles.ingSub}>
                            {ing.amountGrams}g • {ingCals} kcal
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.ingRemoveBtn}
                          onPress={() => removeIngredient(idx)}
                        >
                          <Minus
                            size={14}
                            color={theme.colors.error}
                            strokeWidth={2.5}
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Search to add ingredient */}
              <Text style={[styles.listSection, { marginTop: 12 }]}>
                ADICIONAR ALIMENTO
              </Text>
              <View
                style={[
                  styles.searchBar,
                  { marginHorizontal: 0, marginBottom: 8 },
                ]}
              >
                <Search
                  size={14}
                  color={theme.colors.textMuted}
                  strokeWidth={2}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar alimento..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={ingFoodSearch}
                  onChangeText={setIngFoodSearch}
                  autoCapitalize="none"
                />
              </View>

              {/* Category Scroller for Ingredients */}
              <View
                style={[
                  styles.categoriesWrapper,
                  { marginHorizontal: 0, marginBottom: 12 },
                ]}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoriesList}
                >
                  {FOOD_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.id] || Zap;
                    const isActive = ingActiveCategory === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.categoryChip,
                          isActive && styles.categoryChipActive,
                          { height: 32, paddingVertical: 0 },
                        ]}
                        onPress={() => setIngActiveCategory(cat.id)}
                      >
                        <Icon
                          size={12}
                          color={isActive ? "#fff" : theme.colors.textMuted}
                          strokeWidth={2.5}
                        />
                        <Text
                          style={[
                            styles.categoryLabel,
                            isActive && styles.categoryLabelActive,
                            { fontSize: 11 },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {isSearchingIngApi && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingVertical: 10,
                    gap: 8,
                  }}
                >
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                  <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>
                    Buscando na web...
                  </Text>
                </View>
              )}

              {[...ingFilteredFoods, ...ingApiResults].map((food, idx) => {
                const isApi = food.id?.startsWith("off-");
                const dominantColor = getDominantColor(food);
                return (
                  <TouchableOpacity
                    key={`${food.id}-${idx}`}
                    style={[
                      styles.foodCard,
                      {
                        marginBottom: 8,
                        borderLeftColor: dominantColor,
                        borderLeftWidth: 4,
                      },
                    ]}
                    onPress={() => openAddIngredient(food)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.foodCardContent}>
                      <View
                        style={[
                          styles.foodIconBg,
                          isApi && {
                            backgroundColor: theme.colors.surfaceElevated,
                          },
                        ]}
                      >
                        {isApi ? (
                          <Globe
                            size={16}
                            color={theme.colors.textMuted}
                            strokeWidth={2.5}
                          />
                        ) : (
                          <Apple
                            size={16}
                            color={theme.colors.primary}
                            strokeWidth={2.5}
                          />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.foodName}>{food.name}</Text>
                        <Text style={styles.foodSub}>
                          {food.servingSize || 100}
                          {food.servingUnit || "g"} •{" "}
                          {Math.round(
                            (food.calories * (food.servingSize || 100)) / 100,
                          )}{" "}
                          kcal
                        </Text>
                        <View style={styles.macroBadgeRow}>
                          <MacroBadge
                            label="P"
                            value={Math.ceil(
                              (food.protein * (food.servingSize || 100)) / 100,
                            )}
                            color={theme.colors.protein}
                          />
                          <MacroBadge
                            label="C"
                            value={Math.ceil(
                              (food.carbs * (food.servingSize || 100)) / 100,
                            )}
                            color={theme.colors.carbs}
                          />
                          <MacroBadge
                            label="G"
                            value={Math.ceil(
                              (food.fat * (food.servingSize || 100)) / 100,
                            )}
                            color={theme.colors.fat}
                          />
                        </View>
                      </View>
                      <View style={styles.quickAddBtn}>
                        <Plus
                          size={16}
                          color={theme.colors.primary}
                          strokeWidth={2.5}
                        />
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}

              {ingFilteredFoods.length === 0 && ingApiResults.length === 0 && (
                <View style={[styles.emptyState, { paddingTop: 24 }]}>
                  <Text style={styles.emptySubtitle}>
                    Nenhum alimento encontrado. Crie um na aba Alimentos.
                  </Text>
                </View>
              )}

              <View style={{ height: 40 }} />
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Modal: gram picker for ingredient ── */}
      <Modal visible={!!addingIngredient} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setAddingIngredient(null)}
          />
          <Animated.View
            style={[styles.modalSheet, { marginBottom: keyboardPadding }]}
          >
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>{addingIngredient?.name}</Text>
            <Text style={styles.modalSubtitle}>
              {addingIngredient?.servingSize
                ? `Porção padrão: ${addingIngredient.servingSize}${addingIngredient.servingUnit || "g"}`
                : "Quantidade desejada"}
            </Text>
            <View style={styles.gramRow}>
              <TextInput
                style={styles.gramInput}
                keyboardType="numeric"
                value={ingGrams}
                onChangeText={setIngGrams}
                maxLength={6}
                autoFocus
              />
              <Text style={styles.gramUnit}>
                {addingIngredient?.servingUnit || "gramas"}
              </Text>
            </View>
            {addingIngredient && (
              <View style={styles.previewRow}>
                {[
                  {
                    l: "Kcal",
                    v: Math.round(
                      (addingIngredient.calories * (parseInt(ingGrams) || 0)) /
                        100,
                    ),
                    c: theme.colors.calories,
                  },
                  {
                    l: "Prot",
                    v: Math.round(
                      (addingIngredient.protein * (parseInt(ingGrams) || 0)) /
                        100,
                    ),
                    c: theme.colors.protein,
                  },
                  {
                    l: "Carb",
                    v: Math.round(
                      (addingIngredient.carbs * (parseInt(ingGrams) || 0)) /
                        100,
                    ),
                    c: theme.colors.carbs,
                  },
                  {
                    l: "Gord",
                    v: Math.round(
                      (addingIngredient.fat * (parseInt(ingGrams) || 0)) / 100,
                    ),
                    c: theme.colors.fat,
                  },
                ].map((item) => (
                  <View key={item.l} style={styles.previewItem}>
                    <Text style={[styles.previewValue, { color: item.c }]}>
                      {item.v}
                    </Text>
                    <Text style={styles.previewLabel}>{item.l}</Text>
                  </View>
                ))}
              </View>
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setAddingIngredient(null)}
              >
                <Text style={styles.cancelTxt}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={confirmAddIngredient}
              >
                <Plus size={16} color="#fff" strokeWidth={2.5} />
                <Text style={styles.confirmTxt}>Adicionar</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* ── Modal: Food Creator ── */}
      <Modal visible={foodCreatorOpen} transparent animationType="slide">
        <View style={styles.mealBuilderOverlay}>
          <Animated.View
            style={[styles.mealBuilderSheet, { marginBottom: keyboardPadding }]}
          >
            {/* Header */}
            <View style={styles.mealBuilderHeader}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setFoodCreatorOpen(false)}
              >
                <X
                  size={20}
                  color={theme.colors.textSecondary}
                  strokeWidth={2}
                />
              </TouchableOpacity>
              <Text style={styles.mealBuilderTitle}>Novo Alimento</Text>
              <TouchableOpacity
                style={styles.saveMealBtn}
                onPress={handleSaveNewFood}
              >
                <Check size={18} color="#fff" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: theme.spacing.m }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: theme.colors.secondary + "15",
                  borderRadius: theme.borderRadius.m,
                  padding: theme.spacing.m,
                  marginBottom: theme.spacing.l,
                  borderWidth: 1,
                  borderColor: theme.colors.secondary + "30",
                }}
              >
                <Info
                  size={14}
                  color={theme.colors.secondary}
                  strokeWidth={2}
                />
                <Text
                  style={{
                    fontSize: 12,
                    color: theme.colors.secondary,
                    fontWeight: "500",
                  }}
                >
                  Todos os valores são por 100g do alimento
                </Text>
              </View>

              {/* Name */}
              <Text style={styles.listSection}>NOME DO ALIMENTO</Text>
              <View
                style={[
                  styles.mealNameRow,
                  { marginHorizontal: 0, marginTop: 0 },
                  newFoodNameFocused && { borderColor: theme.colors.primary },
                ]}
              >
                <Tag size={16} color={theme.colors.textMuted} strokeWidth={2} />
                <TextInput
                  style={styles.mealNameInput}
                  placeholder="Ex: Frango Grelhado"
                  placeholderTextColor={theme.colors.textMuted}
                  value={newFoodName}
                  onChangeText={setNewFoodName}
                />
              </View>

              {/* Base Portion for New Food */}
              <Text style={styles.listSection}>PORÇÃO REFERENTE</Text>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
                <View
                  style={[
                    styles.editInput,
                    { flex: 1, height: 48, justifyContent: "center" },
                  ]}
                >
                  <TextInput
                    placeholder="100"
                    placeholderTextColor={theme.colors.textMuted}
                    value={newFoodBaseAmount}
                    onChangeText={setNewFoodBaseAmount}
                    keyboardType="numeric"
                    style={{
                      color: theme.colors.text,
                      fontSize: 14,
                      fontWeight: "700",
                    }}
                  />
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    backgroundColor: theme.colors.surfaceSelected,
                    borderRadius: 12,
                    padding: 4,
                  }}
                >
                  {["g", "ml", "un"].map((u) => (
                    <TouchableOpacity
                      key={u}
                      onPress={() => setNewFoodBaseUnit(u)}
                      style={{
                        paddingHorizontal: 12,
                        justifyContent: "center",
                        borderRadius: 8,
                        backgroundColor:
                          newFoodBaseUnit === u
                            ? theme.colors.primary
                            : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color:
                            newFoodBaseUnit === u
                              ? "#fff"
                              : theme.colors.textMuted,
                        }}
                      >
                        {u}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Macros */}
              <Text style={styles.listSection}>MACRONUTRIENTES (100G)</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.editLabel, { color: theme.colors.protein }]}
                  >
                    PROTEÍNA
                  </Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      { borderColor: theme.colors.protein + "44" },
                    ]}
                    placeholder="0"
                    placeholderTextColor={theme.colors.textMuted}
                    value={newFoodProtein}
                    onChangeText={setNewFoodProtein}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.editLabel, { color: theme.colors.carbs }]}
                  >
                    CARBS
                  </Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      { borderColor: theme.colors.carbs + "44" },
                    ]}
                    placeholder="0"
                    placeholderTextColor={theme.colors.textMuted}
                    value={newFoodCarbs}
                    onChangeText={setNewFoodCarbs}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.editLabel, { color: theme.colors.fat }]}>
                    GORDURA
                  </Text>
                  <TextInput
                    style={[
                      styles.editInput,
                      { borderColor: theme.colors.fat + "44" },
                    ]}
                    placeholder="0"
                    placeholderTextColor={theme.colors.textMuted}
                    value={newFoodFat}
                    onChangeText={setNewFoodFat}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Auto Calorie */}
              <View
                style={[
                  styles.autoCalRow,
                  {
                    marginTop: 20,
                    borderColor: theme.colors.calories + "44",
                    borderWidth: 1,
                  },
                ]}
              >
                <FlameKindling
                  size={18}
                  color={theme.colors.calories}
                  strokeWidth={2}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.autoCalLabel}>Calorias calculadas</Text>
                  <Text style={{ fontSize: 10, color: theme.colors.textMuted }}>
                    Proteína×4 + Carbs×4 + Gordura×9
                  </Text>
                </View>
                <Text
                  style={[
                    styles.autoCalValue,
                    { color: theme.colors.calories },
                  ]}
                >
                  {newFoodAutoCals}
                </Text>
              </View>
              <View style={{ height: 100 }} />
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

// ─────────────────────────────────────────────
// Edit Food Modal
// ─────────────────────────────────────────────
interface EditFoodModalProps {
  food: Food | null;
  onClose: () => void;
  onSave: (updated: Omit<Food, "id">) => void;
}

function EditFoodModal({ food, onClose, onSave }: EditFoodModalProps) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const { showAlert } = useMacros();
  const keyboardPadding = useAnimatedKeyboard();
  const [name, setName] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [servingSize, setServingSize] = useState("100");
  const [servingUnit, setServingUnit] = useState("g");

  React.useEffect(() => {
    if (food) {
      setName(food.name);
      setProtein(String(food.protein));
      setCarbs(String(food.carbs));
      setFat(String(food.fat));
      setServingSize(String(food.servingSize || 100));
      setServingUnit(food.servingUnit || "g");
    }
  }, [food]);

  const autoCalories = calcFromMacros(
    parseFloat(protein) || 0,
    parseFloat(carbs) || 0,
    parseFloat(fat) || 0,
  );

  const handleSave = () => {
    if (!name.trim()) {
      showAlert("Nome obrigatório", "Informe o nome do alimento.", "warning");
      return;
    }
    onSave({
      name: name.trim(),
      protein: parseFloat(protein) || 0,
      carbs: parseFloat(carbs) || 0,
      fat: parseFloat(fat) || 0,
      calories: autoCalories,
      servingSize: parseFloat(servingSize) || 100,
      servingUnit: servingUnit,
    });
  };

  return (
    <Modal visible={!!food} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={{ flex: 1 }}
          activeOpacity={1}
          onPress={onClose}
        />
        <Animated.View
          style={[
            styles.modalSheet,
            {
              paddingBottom: 24,
              maxHeight: "90%",
              marginBottom: keyboardPadding,
            },
          ]}
        >
          <View style={styles.modalHandle} />
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.modalTitle}>Editar Alimento</Text>

            {/* Porção Reference in Edit */}
            <Text style={styles.listSection}>PORÇÃO REFERENTE</Text>
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
              <View style={[styles.editInput, { flex: 1, paddingVertical: 8 }]}>
                <TextInput
                  value={servingSize}
                  onChangeText={setServingSize}
                  keyboardType="numeric"
                  style={{
                    color: theme.colors.text,
                    fontSize: 14,
                    fontWeight: "700",
                  }}
                />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: theme.colors.surfaceSelected,
                  borderRadius: 12,
                  padding: 4,
                }}
              >
                {["g", "ml", "un"].map((u) => (
                  <TouchableOpacity
                    key={u}
                    onPress={() => setServingUnit(u)}
                    style={{
                      paddingHorizontal: 12,
                      justifyContent: "center",
                      borderRadius: 8,
                      backgroundColor:
                        servingUnit === u
                          ? theme.colors.primary
                          : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "700",
                        color:
                          servingUnit === u ? "#fff" : theme.colors.textMuted,
                      }}
                    >
                      {u}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Name */}
            <View style={styles.editFieldRow}>
              <Text style={styles.editLabel}>NOME</Text>
              <TextInput
                style={styles.editInput}
                value={name}
                onChangeText={setName}
                placeholder="Nome do alimento"
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>

            {/* Macros row */}
            <View style={styles.editMacroGrid}>
              {[
                {
                  label: "PROTEÍNA",
                  val: protein,
                  set: setProtein,
                  color: theme.colors.protein,
                },
                {
                  label: "CARBS",
                  val: carbs,
                  set: setCarbs,
                  color: theme.colors.carbs,
                },
                {
                  label: "GORDURA",
                  val: fat,
                  set: setFat,
                  color: theme.colors.fat,
                },
              ].map((f) => (
                <View key={f.label} style={{ flex: 1 }}>
                  <Text style={[styles.editLabel, { color: f.color }]}>
                    {f.label}
                  </Text>
                  <TextInput
                    style={[styles.editInput, { borderColor: f.color + "44" }]}
                    value={f.val}
                    onChangeText={f.set}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={theme.colors.textMuted}
                  />
                </View>
              ))}
            </View>

            {/* Auto calories display */}
            <View style={styles.autoCalRow}>
              <FlameKindling
                size={16}
                color={theme.colors.calories}
                strokeWidth={2}
              />
              <Text style={styles.autoCalLabel}>Calorias calculadas:</Text>
              <Text
                style={[styles.autoCalValue, { color: theme.colors.calories }]}
              >
                {autoCalories} kcal
              </Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelTxt}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleSave}>
                <Check size={16} color="#fff" strokeWidth={2.5} />
                <Text style={styles.confirmTxt}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────
function getStyles(theme: any) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },

    // ── Main Tabs ──
    mainTabRow: {
      flexDirection: "row",
      marginHorizontal: theme.spacing.m,
      marginTop: theme.spacing.s,
      marginBottom: theme.spacing.m,
      backgroundColor: theme.colors.surface,
      borderRadius: 14,
      padding: 6,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    mainTab: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 10,
      borderRadius: theme.borderRadius.s,
      gap: 6,
    },
    mainTabActive: {
      backgroundColor: theme.colors.primary,
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.6,
      shadowRadius: 10,
      elevation: 8,
    },
    mainTabText: {
      fontSize: theme.fontSize.s,
      fontWeight: "700",
      color: theme.colors.textMuted,
    },
    mainTabTextActive: {
      color: "#fff",
    },

    // ── Search ──
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      marginHorizontal: theme.spacing.m,
      marginBottom: theme.spacing.s,
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      height: 48,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.fontSize.m,
    },

    // ── List ──
    listSection: {
      fontSize: 11,
      fontWeight: "800",
      color: theme.colors.textMuted,
      letterSpacing: 1.2,
      paddingHorizontal: theme.spacing.s,
      marginBottom: 12,
      marginTop: 16,
      textTransform: "uppercase",
    },
    listContent: {
      paddingHorizontal: theme.spacing.m,
      paddingBottom: 60,
    },

    // ── Food Card ──
    foodCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      overflow: "hidden",
    },
    foodCardContent: {
      flexDirection: "row",
      alignItems: "center",
      padding: theme.spacing.m,
      gap: 10,
    },
    foodIconBg: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.colors.primary + "22",
      alignItems: "center",
      justifyContent: "center",
    },
    mealIconBg: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.colors.secondary + "22",
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    foodName: {
      fontSize: theme.fontSize.m,
      fontWeight: "600",
      color: theme.colors.text,
    },
    foodSub: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginTop: 2,
      marginBottom: 6,
    },
    macroBadgeRow: { flexDirection: "row" },
    foodActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    iconBtn: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: theme.colors.surfaceSelected,
      alignItems: "center",
      justifyContent: "center",
    },
    quickAddBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.colors.primary + "22",
      borderWidth: 1,
      borderColor: theme.colors.primary + "44",
      alignItems: "center",
      justifyContent: "center",
    },

    // ── Meal Card ──
    mealCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      overflow: "hidden",
    },
    mealCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: theme.spacing.m,
    },
    mealIngList: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderLight,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: theme.spacing.s,
    },
    mealIngItem: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginBottom: 2,
    },

    // ── Empty State ──
    emptyState: {
      paddingTop: 60,
      alignItems: "center",
      gap: 10,
    },
    emptyTitle: {
      fontSize: theme.fontSize.l,
      fontWeight: "700",
      color: theme.colors.text,
    },
    emptySubtitle: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textMuted,
      textAlign: "center",
      paddingHorizontal: 40,
    },

    // ── Bottom Area ──
    // ── Header ──
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: theme.spacing.m,
      paddingTop: theme.spacing.s,
      marginBottom: theme.spacing.m,
    },
    headerTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: "800",
      color: theme.colors.text,
      letterSpacing: -0.5,
    },
    headerSub: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    headerIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: theme.colors.primary + "15",
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    bottomArea: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: theme.spacing.m,
      backgroundColor: "transparent",
    },
    createBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.primary,
      paddingVertical: 16,
      borderRadius: 16,
      gap: 10,
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.5,
      shadowRadius: 15,
      shadowOffset: { width: 0, height: 10 },
      elevation: 8,
    },
    createBtnText: {
      color: "#fff",
      fontSize: theme.fontSize.m,
      fontWeight: "700",
    },

    // ── Modal ──
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.75)",
      justifyContent: "flex-end",
    },
    modalSheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: theme.spacing.l,
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderLight,
    },
    modalHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.borderLight,
      alignSelf: "center",
      marginBottom: theme.spacing.m,
    },
    modalTitle: {
      fontSize: theme.fontSize.l,
      fontWeight: "800",
      color: theme.colors.text,
      textAlign: "center",
      marginBottom: 4,
    },
    modalSubtitle: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textMuted,
      textAlign: "center",
      marginBottom: theme.spacing.l,
    },
    gramRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: theme.spacing.m,
      gap: 12,
    },
    gramInput: {
      backgroundColor: theme.colors.surfaceSelected,
      color: theme.colors.text,
      fontSize: 28,
      fontWeight: "800",
      padding: theme.spacing.m,
      borderRadius: theme.borderRadius.m,
      width: 100,
      textAlign: "center",
      borderWidth: 2,
      borderColor: theme.colors.primary,
    },
    gramUnit: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.l,
    },
    previewRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: theme.borderRadius.m,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.l,
    },
    previewItem: { alignItems: "center" },
    previewValue: { fontSize: theme.fontSize.l, fontWeight: "800" },
    previewUnit: { fontSize: 10, color: theme.colors.textMuted, marginTop: -2 },
    previewLabel: {
      fontSize: 10,
      color: theme.colors.textSecondary,
      marginTop: 4,
    },
    modalActions: {
      flexDirection: "row",
      gap: 10,
    },
    cancelBtn: {
      flex: 1,
      padding: theme.spacing.m,
      alignItems: "center",
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: theme.borderRadius.m,
    },
    cancelTxt: {
      color: theme.colors.textSecondary,
      fontSize: theme.fontSize.m,
      fontWeight: "600",
    },
    confirmBtn: {
      flex: 2,
      flexDirection: "row",
      padding: theme.spacing.m,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 4,
      gap: 6,
    },
    confirmTxt: {
      color: "#fff",
      fontSize: theme.fontSize.m,
      fontWeight: "700",
    },

    // ── Edit Food Modal ──
    editFieldRow: {
      marginBottom: theme.spacing.m,
    },
    editLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.textMuted,
      letterSpacing: 1.2,
      marginBottom: 6,
    },
    editInput: {
      backgroundColor: theme.colors.surfaceSelected,
      color: theme.colors.text,
      fontSize: theme.fontSize.m,
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: 12,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
    },
    editMacroGrid: {
      flexDirection: "row",
      gap: 8,
      marginBottom: theme.spacing.m,
    },
    autoCalRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: theme.borderRadius.m,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.l,
    },
    autoCalLabel: {
      flex: 1,
      fontSize: theme.fontSize.s,
      color: theme.colors.textSecondary,
    },
    autoCalValue: {
      fontSize: theme.fontSize.l,
      fontWeight: "800",
    },

    // ── Meal Builder ──
    mealBuilderOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.75)",
    },
    mealBuilderSheet: {
      flex: 1,
      marginTop: 60,
      backgroundColor: theme.colors.background,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      overflow: "hidden",
    },
    mealBuilderHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: theme.spacing.m,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderLight,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    mealBuilderTitle: {
      flex: 1,
      textAlign: "center",
      fontSize: theme.fontSize.l,
      fontWeight: "800",
      color: theme.colors.text,
    },
    saveMealBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.primary,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.5,
      shadowRadius: 8,
      elevation: 4,
    },
    mealNameRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      marginHorizontal: theme.spacing.m,
      marginVertical: theme.spacing.m,
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      height: 50,
      gap: 10,
    },
    mealNameInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.fontSize.m,
      fontWeight: "600",
    },
    mealTotalsRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      backgroundColor: theme.colors.surface,
      marginHorizontal: theme.spacing.m,
      marginBottom: theme.spacing.m,
      borderRadius: theme.borderRadius.m,
      padding: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    mealTotalItem: { alignItems: "center" },
    mealTotalVal: {
      fontSize: theme.fontSize.xl,
      fontWeight: "800",
    },
    mealTotalLabel: {
      fontSize: 10,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    ingSection: { marginBottom: 4 },
    ingRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: theme.spacing.m,
      paddingVertical: theme.spacing.s,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderLight,
    },
    ingName: {
      fontSize: theme.fontSize.m,
      fontWeight: "600",
      color: theme.colors.text,
    },
    ingSub: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    ingRemoveBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.colors.error + "22",
      alignItems: "center",
      justifyContent: "center",
    },
    mealSelectorGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 8,
      marginBottom: 16,
    },
    mealChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.surfaceBorder,
      backgroundColor: theme.colors.surfaceElevated,
      minWidth: "45%",
      alignItems: "center",
    },
    mealChipText: {
      color: theme.colors.textMuted,
      fontSize: theme.fontSize.s,
      fontWeight: "600",
    },
    categoriesWrapper: {
      marginBottom: theme.spacing.m,
    },
    categoriesList: {
      paddingHorizontal: theme.spacing.m,
      paddingBottom: 4,
    },
    categoryChip: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceElevated,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      marginRight: 8,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    categoryChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    categoryLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.textMuted,
      marginLeft: 6,
    },
    categoryLabelActive: {
      color: "#fff",
    },
    // ── Sort Row ──
    sortRow: {
      flexDirection: "row",
      gap: 6,
      paddingHorizontal: 4,
      marginBottom: 8,
      marginTop: 4,
    },
    sortChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.borderRadius.full,
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    sortChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    sortChipText: {
      fontSize: 12,
      fontWeight: "600",
      color: theme.colors.textMuted,
    },
    sortChipTextActive: {
      color: "#fff",
    },
    // ── API Error UI ──
    errorBox: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.error + "15",
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginHorizontal: 4,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.colors.error + "40",
      gap: 8,
    },
    errorText: {
      flex: 1,
      fontSize: 12,
      color: theme.colors.error,
      fontWeight: "500",
    },
    retryBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: theme.colors.error,
      borderRadius: 8,
    },
    retryText: {
      fontSize: 12,
      fontWeight: "700",
      color: "#fff",
    },
    // ── Copy Day Button ──
    copyDayBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: theme.spacing.m,
      marginBottom: theme.spacing.s,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: theme.borderRadius.m,
      backgroundColor: theme.colors.primary + "14",
      borderWidth: 1,
      borderColor: theme.colors.primary + "30",
    },
    copyDayBtnText: {
      flex: 1,
      fontSize: theme.fontSize.s,
      fontWeight: "600",
      color: theme.colors.primary,
    },
    // ── Copy Day Modal ──
    copyModalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "flex-end",
    },
    copyModalSheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: theme.spacing.l,
      paddingTop: 12,
      paddingBottom: 32,
      maxHeight: "85%",
    },
    copyModalHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.borderLight,
      alignSelf: "center",
      marginBottom: 16,
    },
    copyModalTitle: {
      fontSize: theme.fontSize.l,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: 4,
    },
    copyModalSub: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textMuted,
      marginBottom: 16,
    },
    copyDayEntry: {
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      padding: 12,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    copyDayEntrySelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + "12",
    },
    copyDayEntryHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    copyDayEntryLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    copyDayCheckbox: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: theme.colors.borderLight,
      alignItems: "center",
      justifyContent: "center",
    },
    copyDayCheckboxSelected: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    copyDayLabel: {
      fontSize: theme.fontSize.m,
      fontWeight: "700",
      color: theme.colors.text,
    },
    copyDayKcal: {
      fontSize: theme.fontSize.s,
      fontWeight: "600",
      color: theme.colors.textMuted,
    },
    copyDayFoodList: {
      gap: 2,
    },
    copyDayFoodItem: {
      fontSize: 12,
      color: theme.colors.textSecondary,
      lineHeight: 18,
    },
    copyConfirmBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: theme.colors.primary,
      borderRadius: theme.borderRadius.m,
      paddingVertical: 14,
      marginTop: 16,
    },
    copyConfirmText: {
      fontSize: theme.fontSize.m,
      fontWeight: "700",
      color: "#fff",
    },
    scannedCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 10,
      elevation: 5,
      width: "100%",
    },
    scannedCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    scannedFoodName: {
      fontSize: theme.fontSize.m,
      fontWeight: "700",
      color: theme.colors.text,
    },
    scannedFoodSub: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    scannedFavBtn: {
      padding: 8,
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: 20,
    },
    scannedMacrosRow: {
      flexDirection: "row",
      justifyContent: "space-around",
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      paddingVertical: 10,
      marginBottom: 16,
    },
    scannedMacro: {
      alignItems: "center",
    },
    scannedMacroVal: {
      fontSize: theme.fontSize.m,
      fontWeight: "700",
    },
    scannedMacroLabel: {
      fontSize: 10,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    scannedActions: {
      flexDirection: "row",
      gap: 10,
    },
    scannedActionBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: theme.borderRadius.s,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 6,
    },
    scannedCancelBtn: {
      backgroundColor: theme.colors.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    scannedCancelText: {
      color: theme.colors.textSecondary,
      fontWeight: "600",
      fontSize: 13,
    },
    scannedAddBtn: {
      backgroundColor: theme.colors.primary,
    },
    scannedAddText: {
      color: "#fff",
      fontWeight: "700",
      fontSize: 13,
    },
    copyTabRow: {
      flexDirection: "row",
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      padding: 4,
      marginBottom: 16,
    },
    copyTab: {
      flex: 1,
      paddingVertical: 8,
      alignItems: "center",
      borderRadius: theme.borderRadius.s - 2,
    },
    copyTabActive: {
      backgroundColor: theme.colors.surface,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 2,
    },
    copyTabText: {
      fontSize: theme.fontSize.s,
      fontWeight: "600",
      color: theme.colors.textMuted,
    },
    copyTabTextActive: {
      color: theme.colors.primary,
      fontWeight: "700",
    },
    clearHistoryBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 6,
      alignSelf: "flex-end",
      marginBottom: 10,
      paddingVertical: 4,
      paddingHorizontal: 8,
    },
    clearHistoryText: {
      fontSize: 11,
      fontWeight: "600",
      color: theme.colors.error,
    },
    historyItemRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      paddingHorizontal: 14,
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    historyItemName: {
      fontSize: theme.fontSize.s,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: 2,
    },
    historyItemSub: {
      fontSize: 11,
      color: theme.colors.textMuted,
    },
    recentScansContainer: {
      marginBottom: 16,
    },
    recentScansList: {
      paddingVertical: 4,
      gap: 10,
      paddingRight: 20,
    },
    recentScanCard: {
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.s,
      padding: 10,
      width: 160,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    recentScanName: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: 2,
    },
    recentScanKcal: {
      fontSize: 10,
      color: theme.colors.textMuted,
    },
    recentScanAddIcon: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.colors.primary + "15",
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
