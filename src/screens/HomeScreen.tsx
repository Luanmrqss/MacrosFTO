import { SettingsService } from "../database/services/SettingsService";
import { DiaryService } from "../database/services/DiaryService";
import { NavigationProp, useNavigation, useFocusEffect } from "@react-navigation/native";
import {
  Apple,
  Beef,
  Check,
  ChevronRight,
  Coffee,
  Cookie,
  Droplet,
  Drumstick,
  Fish,
  Flame,
  GlassWater,
  Grape,
  Leaf,
  Minus,
  Moon,
  Pencil,
  Pizza,
  Plus,
  Sandwich,
  Sunset,
  Timer,
  Trash2,
  UtensilsCrossed,
} from "lucide-react-native";

import React, { useEffect, useState, useCallback } from "react";
import {
  Animated,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RootStackParamList } from "../../App";
import CalorieRing from "../components/CalorieRing";
import MacroChip from "../components/MacroChip";
import FreeMealCard from "../components/FreeMealCard";
import FastingCard from "../components/FastingCard";
import FastingDetailModal from "../components/FastingDetailModal";
import { EatenFood, MealKey, useMacros } from "../context/MacrosContext";
import { useFasting } from "../context/FastingContext";

import { useTheme } from "../context/ThemeContext";
import { useAnimatedKeyboard } from "../hooks/useAnimatedKeyboard";
import { getLocalDateString, getFridayOfCurrentWeek, getWeekendDates, isWeekendDay } from "../utils/dateUtils";

const AVAILABLE_ICONS = {
  Sunset,
  UtensilsCrossed,
  Moon,
  Cookie,
  Coffee,
  Pizza,
  Apple,
  Beef,
  Fish,
  Grape,
  Sandwich,
  Leaf,
  Drumstick,
  Milk: GlassWater, // Fallback to GlassWater if Milk is not available or similar
};

const getMealIcon = (iconName: string) => {
  return (AVAILABLE_ICONS as any)[iconName] || UtensilsCrossed;
};

interface EditState {
  food: EatenFood;
  mealKey: MealKey;
  amount: string;
}

export default function HomeScreen() {
  const {
    targets,
    adjustedTargets,
    meals,
    removeFoodFromMeal,
    updateFoodInMeal,
    mealMetadata,
    updateMealMetadata,
    exerciseCalories,
    exercises,
    addExercise,
    removeExercise,
    waterIntake,
    addWater,
    setWater,
    addNewMeal,
    deleteMeal,
    currentDate,
    setCurrentDate,
    pendingDelete,
    undoRemoveFood,
  } = useMacros();
  const { isFastingEnabled } = useFasting();
  const [isFastingModalVisible, setIsFastingModalVisible] = useState(false);
  const { theme } = useTheme();

  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const keyboardPadding = useAnimatedKeyboard();
  const styles = getStyles(theme);

  const [editState, setEditState] = useState<EditState | null>(null);
  const [mealEditKey, setMealEditKey] = useState<MealKey | null>(null);
  const [tempMealTitle, setTempMealTitle] = useState("");
  const [tempMealColor, setTempMealColor] = useState("");
  const [tempMealIcon, setTempMealIcon] = useState("");
  const [userName, setUserName] = useState("Usuário");

  const [exerciseEditVisible, setExerciseEditVisible] = useState(false);
  const [tempExerciseCals, setTempExerciseCals] = useState("");
  const [tempExerciseName, setTempExerciseName] = useState("");
  const [showDateStrip, setShowDateStrip] = useState(false);
  const [freeMealDecision, setFreeMealDecision] = useState<string | null>(null);
  const [isFreeMealLoggedThisWeekend, setIsFreeMealLoggedThisWeekend] = useState(false);

  const loadDecision = useCallback(async () => {
    try {
      const friKey = getFridayOfCurrentWeek(currentDate);
      const decision = await SettingsService.getSetting(`free_meal_decision_${friKey}`);
      setFreeMealDecision(decision ?? null);

      // Check if free meal already used this weekend
      const weekendDates = getWeekendDates(currentDate);
      let logged = false;

      // 1. Check database for all weekend days
      for (const ds of weekendDates) {
        const foods = await DiaryService.getEatenFoods(ds);
        if (foods && foods.some((f) => f.mealCategoryId === "free_meal")) {
          logged = true;
          break;
        }
      }

      // 2. Extra safety: Check if current date in 'meals' has it (covers immediate state change)
      const isViewingWeekend = isWeekendDay(currentDate);
      if (isViewingWeekend && meals["free_meal"] && meals["free_meal"].length > 0) {
        logged = true;
      }
      
      setIsFreeMealLoggedThisWeekend(logged);
    } catch (err) {
      console.error("[HomeScreen] loadDecision error:", err);
    }
  }, [currentDate, meals]);

  // Combined effect: triggered on focus and when meals/date change
  useFocusEffect(
    useCallback(() => {
      loadDecision();
    }, [loadDecision])
  );

  useEffect(() => {
    loadDecision();
  }, [meals, currentDate, loadDecision]);

  // ── SnackBar (undo delete) animation ──────────────────────
  const snackOpacity = React.useRef(new Animated.Value(0)).current;
  const snackTranslate = React.useRef(new Animated.Value(30)).current;

  React.useEffect(() => {
    if (pendingDelete) {
      Animated.parallel([
        Animated.spring(snackTranslate, {
          toValue: 0,
          useNativeDriver: true,
          tension: 80,
          friction: 10,
        }),
        Animated.timing(snackOpacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(snackTranslate, {
          toValue: 30,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(snackOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [pendingDelete]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      loadProfileName();
    });
    return unsubscribe;
  }, [navigation]);

  const loadProfileName = async () => {
    try {
      const stored = await SettingsService.getSetting("user_profile");
      if (stored) {
        const data = JSON.parse(stored);
        if (data.name) setUserName(data.name);
      }
    } catch (e) {
      console.error("Home: failed to load profile name", e);
    }
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return "??";
    const first = parts[0][0];
    const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
    return (first + last).toUpperCase();
  };

  const totals = React.useMemo(() => {
    let cals = 0,
      prot = 0,
      carbs = 0,
      fat = 0;
    Object.keys(meals).forEach((mealKey) => {
      // Exclude Free Meal from daily calculations
      if (mealKey === "free_meal") return;

      meals[mealKey].forEach((f: EatenFood) => {
        cals += f.calories || 0;
        prot += f.protein || 0;
        carbs += f.carbs || 0;
        fat += f.fat || 0;
      });
    });
    return { calories: cals, protein: prot, carbs, fat };
  }, [meals]);

  // Today's date formatted
  const selectedDate = new Date(currentDate + "T12:00:00");
  const dateStr = selectedDate.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const capitalized = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);

  const isToday = currentDate === getLocalDateString();

  // Generate last 14 days
  const dateStrip = React.useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const iso = getLocalDateString(d);
      const dayName = d
        .toLocaleDateString("pt-BR", { weekday: "short" })
        .toUpperCase()
        .replace(".", "");
      const dayNum = d.getDate();
      days.push({ iso, dayName, dayNum });
    }
    return days;
  }, []);

  const dateListRef = React.useRef<ScrollView>(null);

  useEffect(() => {
    // Scroll to the end (today) whenever strip opens
    if (showDateStrip) {
      setTimeout(() => {
        dateListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [showDateStrip]);

  const openEdit = (food: EatenFood, mealKey: MealKey) => {
    setEditState({ food, mealKey, amount: String(food.amountGrams) });
  };

  const confirmEdit = () => {
    if (!editState) return;
    const newAmt = parseInt(editState.amount, 10);
    if (isNaN(newAmt) || newAmt <= 0) return;
    updateFoodInMeal(editState.mealKey, editState.food.id, newAmt);
    setEditState(null);
  };

  const openMealEdit = (key: MealKey) => {
    const meta = mealMetadata[key];
    setMealEditKey(key);
    setTempMealTitle(meta.name);
    setTempMealColor(meta.color);
    setTempMealIcon(meta.icon || "UtensilsCrossed");
  };

  const confirmMealEdit = () => {
    if (!mealEditKey) return;
    updateMealMetadata(mealEditKey, {
      name: tempMealTitle,
      color: tempMealColor,
      icon: tempMealIcon,
    });
    setMealEditKey(null);
  };

  const openExerciseEdit = () => {
    setTempExerciseCals("");
    setTempExerciseName("");
    setExerciseEditVisible(true);
  };

  const confirmExerciseEdit = () => {
    const cals = parseInt(tempExerciseCals, 10);
    const name = tempExerciseName.trim() || "Atividade Física";
    if (!isNaN(cals) && cals > 0) {
      addExercise(name, cals);
    }
    setExerciseEditVisible(false);
  };

  const renderMealCard = (key: MealKey) => {
    const meta = mealMetadata[key];
    if (!meta) return null; // Defensive check

    const mealFoods: EatenFood[] = meals[key] || [];
    const mealCals = mealFoods.reduce((sum, f) => sum + (f.calories || 0), 0);
    const MealIcon = getMealIcon(meta.icon);

    return (
      <TouchableOpacity
        key={key}
        style={styles.mealCard}
        onPress={() =>
          navigation.navigate("Search", {
            mealKey: key,
            mealName: meta.name,
          })
        }
        onLongPress={() => openMealEdit(key)}
        activeOpacity={0.9}
      >
        {/* Meal Header */}
        <View style={styles.mealHeader}>
          <View style={styles.mealLeft}>
            <View
              style={[
                styles.mealIconBg,
                { backgroundColor: meta.color + "22" },
              ]}
            >
              <MealIcon size={20} color={meta.color} strokeWidth={2} />
            </View>
            <View>
              <Text style={styles.mealTitle}>{meta.name}</Text>
              <Text style={styles.mealSubtitle}>
                {mealFoods.length > 0
                  ? `${mealFoods.length} item(s)`
                  : "Não registrado"}
              </Text>
            </View>
          </View>
          <View style={styles.mealRight}>
            {mealFoods.length > 0 && (
              <View
                style={[
                  styles.calsBadge,
                  { backgroundColor: meta.color + "22" },
                ]}
              >
                <Flame size={10} color={meta.color} strokeWidth={2.5} />
                <Text style={[styles.calsBadgeText, { color: meta.color }]}>
                  {mealCals} kcal
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={[styles.addMealBtn, { backgroundColor: meta.color }]}
              onPress={() =>
                navigation.navigate("Search", {
                  mealKey: key,
                  mealName: meta.name,
                })
              }
            >
              <Plus size={18} color="#fff" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Food Items */}
        {mealFoods.length > 0 && (
          <View style={styles.foodList}>
            {mealFoods.map((food, idx) => (
              <TouchableOpacity
                key={food.id}
                style={[
                  styles.foodRow,
                  idx === mealFoods.length - 1 && { borderBottomWidth: 0 },
                ]}
                onPress={() => openEdit(food, key)}
                activeOpacity={0.7}
              >
                <View style={styles.foodLeft}>
                  <Text style={styles.foodName}>{food.name}</Text>
                  <Text style={styles.foodDetail}>
                    {food.amountGrams}
                    {food.servingUnit || "g"} • P:{Math.ceil(food.protein)}g C:
                    {Math.ceil(food.carbs)}g G:
                    {Math.ceil(food.fat)}g
                  </Text>
                </View>
                <View style={styles.foodRight}>
                  <Text style={styles.foodCals}>{food.calories} kcal</Text>
                  {/* Edit */}
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: meta.color + "22" },
                    ]}
                    onPress={() => openEdit(food, key)}
                  >
                    <Pencil size={13} color={meta.color} strokeWidth={2} />
                  </TouchableOpacity>
                  {/* Delete */}
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: theme.colors.error + "22" },
                    ]}
                    onPress={() => removeFoodFromMeal(key, food.id)}
                  >
                    <Trash2
                      size={13}
                      color={theme.colors.error}
                      strokeWidth={2}
                    />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Edit modal preview values
  const editPreview = editState
    ? (() => {
        const amt = parseInt(editState.amount) || 0;
        const baseMult = 100 / editState.food.amountGrams;
        return {
          calories: Math.ceil((editState.food.calories * baseMult * amt) / 100),
          protein: Math.ceil((editState.food.protein * baseMult * amt) / 100),
          carbs: Math.ceil((editState.food.carbs * baseMult * amt) / 100),
          fat: Math.ceil((editState.food.fat * baseMult * amt) / 100),
        };
      })()
    : null;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={theme.colors.background}
      />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header Dashboard */}
        <View style={styles.dashboardHeader}>
          <View style={styles.userRow}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowDateStrip(!showDateStrip)}
              style={styles.dateToggleBtn}
            >
              <Text style={styles.greetingHeader}>MacrosFTO</Text>
              <View style={styles.dateTextRow}>
                <Text style={styles.dateHeader}>{capitalized}</Text>
                <ChevronRight
                  size={14}
                  color={theme.colors.textMuted}
                  style={{
                    transform: [{ rotate: showDateStrip ? "90deg" : "0deg" }],
                    marginLeft: 4,
                  }}
                />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.avatar}
              onPress={() => navigation.navigate("ProfileTab")}
            >
              <Text style={styles.avatarText}>{getInitials(userName)}</Text>
            </TouchableOpacity>
          </View>

          {/* Date Strip */}
          {showDateStrip && (
            <View style={styles.dateStripContainer}>
              <ScrollView
                ref={dateListRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dateStrip}
              >
                {dateStrip.map((item) => {
                  const active = item.iso === currentDate;
                  return (
                    <TouchableOpacity
                      key={item.iso}
                      style={[styles.dateCard, active && styles.dateCardActive]}
                      onPress={() => {
                        setCurrentDate(item.iso);
                        setShowDateStrip(false); // Close after select
                      }}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[styles.dayName, active && styles.dayNameActive]}
                      >
                        {item.dayName}
                      </Text>
                      <Text
                        style={[styles.dayNum, active && styles.dayNumActive]}
                      >
                        {item.dayNum}
                      </Text>
                      {active && <View style={styles.activeDot} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>

        <FreeMealCard triggerCalc={meals} />

        {/* Calorie Ring Card */}
        <View style={styles.ringCard}>
          <CalorieRing
            consumed={totals.calories}
            target={adjustedTargets.calories}
            size={180}
          />

          {/* Macro Row */}
          <View style={styles.macroRow}>
            <MacroChip
              label="Proteína"
              current={totals.protein}
              target={adjustedTargets.protein}
              color={theme.colors.protein}
            />
            <MacroChip
              label="Carboidrato"
              current={totals.carbs}
              target={adjustedTargets.carbs}
              color={theme.colors.carbs}
            />
            <MacroChip
              label="Gordura"
              current={totals.fat}
              target={adjustedTargets.fat}
              color={theme.colors.fat}
            />
          </View>
        </View>

        {/* Meals Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Minhas Refeições</Text>
          <TouchableOpacity
            style={styles.sectionActionBtn}
            onPress={() =>
              addNewMeal(
                "Nova Refeição",
                theme.colors.primary,
                "UtensilsCrossed",
              )
            }
          >
            <Plus size={13} color={theme.colors.primary} strokeWidth={2.5} />
            <Text style={styles.sectionAction}>Adicionar Refeição</Text>
          </TouchableOpacity>
        </View>

        {Object.keys(mealMetadata)
          .filter((key) => key !== "free_meal")
          .map((key) => renderMealCard(key as MealKey))}

        {(() => {
          const hasItems = (meals["free_meal"]?.length || 0) > 0;
          const isWeekend = isWeekendDay(currentDate);
          
          const shouldShowEmpty = freeMealDecision === "yes" && isWeekend && !isFreeMealLoggedThisWeekend;

          if (hasItems || shouldShowEmpty) {
            return renderMealCard("free_meal");
          }
          return null;
        })()}

        {/* Fasting Section */}
        {isFastingEnabled && (
          <View style={{ marginTop: theme.spacing?.l || 24 }}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Jejum Intermitente</Text>
              <TouchableOpacity
                style={styles.sectionActionBtn}
                onPress={() => setIsFastingModalVisible(true)}
              >
                <Timer
                  size={13}
                  color={theme.colors.primary}
                  strokeWidth={2.5}
                />
                <Text
                  style={[styles.sectionAction, { color: theme.colors.primary }]}
                >
                  Ver Detalhes
                </Text>
              </TouchableOpacity>
            </View>
            <FastingCard onOpenDetails={() => setIsFastingModalVisible(true)} />
          </View>
        )}


        {/* Hydration Section */}
        <View style={styles.sectionHeader}>


          <Text style={styles.sectionTitle}>Hidratação</Text>
          <View style={styles.sectionActionBtn}>
            <Droplet
              size={13}
              color={theme.colors.secondary}
              strokeWidth={2.5}
            />
            <Text
              style={[styles.sectionAction, { color: theme.colors.secondary }]}
            >
              {targets.water}ml meta
            </Text>
          </View>
        </View>

        <View style={styles.waterCard}>
          <View style={styles.waterHeader}>
            <View style={styles.waterInfo}>
              <View
                style={[
                  styles.waterIconBg,
                  { backgroundColor: theme.colors.secondary + "22" },
                ]}
              >
                <Droplet
                  size={20}
                  color={theme.colors.secondary}
                  fill={theme.colors.secondary}
                />
              </View>
              <View>
                <Text style={styles.waterTitle}>
                  {waterIntake} <Text style={styles.waterUnit}>ml</Text>
                </Text>
                <Text style={styles.waterSubtitle}>
                  Restam {Math.max(0, targets.water - waterIntake)}ml
                </Text>
              </View>
            </View>
            <View style={styles.waterActions}>
              <TouchableOpacity
                style={styles.waterBtnSmall}
                onPress={() => addWater(-200)}
                activeOpacity={0.7}
              >
                <Minus
                  size={16}
                  color={theme.colors.textMuted}
                  strokeWidth={2.5}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.waterBtn}
                onPress={() => addWater(200)}
                activeOpacity={0.7}
              >
                <Plus size={16} color="#fff" strokeWidth={3} />
                <Text style={styles.waterBtnText}>200ml</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.waterBtn,
                  { backgroundColor: theme.colors.secondary + "44" },
                ]}
                onPress={() => addWater(500)}
                activeOpacity={0.7}
              >
                <Plus
                  size={16}
                  color={theme.colors.secondary}
                  strokeWidth={3}
                />
                <Text
                  style={[
                    styles.waterBtnText,
                    { color: theme.colors.secondary },
                  ]}
                >
                  500ml
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.waterProgressTrack}>
            <View
              style={[
                styles.waterProgressFill,
                {
                  width: `${Math.min(100, (waterIntake / targets.water) * 100)}%`,
                },
              ]}
            />
          </View>
        </View>

        {/* Separator for Exercises */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Exercícios</Text>
        </View>

        {/* Exercise Card */}
        <TouchableOpacity
          style={styles.mealCard}
          onPress={openExerciseEdit}
          activeOpacity={0.9}
        >
          <View style={styles.mealHeader}>
            <View style={styles.mealLeft}>
              <View
                style={[
                  styles.mealIconBg,
                  { backgroundColor: theme.colors.primary + "22" },
                ]}
              >
                <Flame size={20} color={theme.colors.primary} strokeWidth={2} />
              </View>
              <View>
                <Text style={styles.mealTitle}>Atividades físicas</Text>
                <Text style={styles.mealSubtitle}>
                  {exercises.length > 0
                    ? `${exercises.length} atividade(s)`
                    : "Toque para adicionar"}
                </Text>
              </View>
            </View>
            <View style={styles.mealRight}>
              {exerciseCalories > 0 && (
                <View
                  style={[
                    styles.calsBadge,
                    { backgroundColor: theme.colors.primary + "22" },
                  ]}
                >
                  <Flame
                    size={10}
                    color={theme.colors.primary}
                    strokeWidth={2.5}
                  />
                  <Text
                    style={[
                      styles.calsBadgeText,
                      { color: theme.colors.primary },
                    ]}
                  >
                    -{exerciseCalories} kcal
                  </Text>
                </View>
              )}
              <View
                style={[
                  styles.addMealBtn,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                <Plus size={18} color="#fff" strokeWidth={2.5} />
              </View>
            </View>
          </View>

          {/* Activity List */}
          {exercises.length > 0 && (
            <View style={styles.foodList}>
              {exercises.map((ex, idx) => (
                <View
                  key={ex.id}
                  style={[
                    styles.foodRow,
                    idx === exercises.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.foodLeft}>
                    <Text style={styles.foodName}>{ex.name}</Text>
                  </View>
                  <View style={styles.foodRight}>
                    <Text
                      style={[styles.foodCals, { color: theme.colors.primary }]}
                    >
                      -{ex.calories} kcal
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        { backgroundColor: theme.colors.error + "22" },
                      ]}
                      onPress={() => removeExercise(ex.id)}
                    >
                      <Trash2
                        size={13}
                        color={theme.colors.error}
                        strokeWidth={2}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </TouchableOpacity>

        <View style={{ height: insets.bottom + 100 }} />
      </ScrollView>

      {/* ── Undo SnackBar ── */}
      <Animated.View
        pointerEvents={pendingDelete ? "auto" : "none"}
        style={[
          styles.snackBar,
          {
            bottom: insets.bottom + 100,
            opacity: snackOpacity,
            transform: [{ translateY: snackTranslate }],
          },
        ]}
      >
        <Text style={styles.snackText} numberOfLines={1}>
          🗑️ {pendingDelete?.food.name ?? ""} removido
        </Text>
        <TouchableOpacity
          style={styles.snackUndoBtn}
          onPress={undoRemoveFood}
          activeOpacity={0.75}
        >
          <Text style={styles.snackUndoText}>Desfazer</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Edit Food Modal */}
      <Modal visible={!!editState} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setEditState(null)}
          />
          <Animated.View
            style={[
              styles.modalSheet,
              {
                paddingBottom: insets.bottom + 16,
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
              <Text style={styles.modalTitle}>Editar Porção</Text>
              <Text style={styles.modalSubtitle}>{editState?.food.name}</Text>

              <View style={styles.gramRow}>
                <TextInput
                  style={styles.gramInput}
                  keyboardType="numeric"
                  value={editState?.amount ?? ""}
                  onChangeText={(v) =>
                    setEditState((prev) =>
                      prev ? { ...prev, amount: v } : null,
                    )
                  }
                  maxLength={6}
                  autoFocus
                />
                <Text style={styles.gramUnit}>
                  {editState?.food.servingUnit || "gramas"}
                </Text>
              </View>

              {editPreview && (
                <View style={styles.previewRow}>
                  {[
                    {
                      l: "Calorias",
                      v: editPreview.calories,
                      u: "kcal",
                      c: theme.colors.calories,
                    },
                    {
                      l: "Proteína",
                      v: editPreview.protein,
                      u: "g",
                      c: theme.colors.protein,
                    },
                    {
                      l: "Carbs",
                      v: editPreview.carbs,
                      u: "g",
                      c: theme.colors.carbs,
                    },
                    {
                      l: "Gordura",
                      v: editPreview.fat,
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
                  onPress={() => setEditState(null)}
                >
                  <Text style={styles.cancelTxt}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmBtn}
                  onPress={confirmEdit}
                >
                  <Check size={16} color="#fff" strokeWidth={2.5} />
                  <Text style={styles.confirmTxt}>Salvar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* Edit Meal Info Modal */}
      <Modal visible={!!mealEditKey} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setMealEditKey(null)}
          />
          <Animated.View
            style={[
              styles.modalSheet,
              {
                paddingBottom: insets.bottom + 16,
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
              <Text style={styles.modalTitle}>Editar Refeição</Text>
              <Text style={styles.modalSubtitle}>Nome, Cor e Ícone</Text>

              <View style={styles.editFieldRow}>
                <Text style={styles.editLabel}>NOME</Text>
                <TextInput
                  style={styles.editInput}
                  value={tempMealTitle}
                  onChangeText={setTempMealTitle}
                  placeholder="Ex: Café da Manhã"
                  placeholderTextColor={theme.colors.textMuted}
                />
              </View>

              <Text style={styles.editLabel}>COR DE DESTAQUE</Text>
              <View style={styles.colorPalette}>
                {[
                  theme.colors.protein,
                  theme.colors.carbs,
                  theme.colors.calories,
                  theme.colors.fat,
                  theme.colors.secondary,
                  theme.colors.primary,
                  "#F472B6", // Pink
                  "#A78BFA", // Violet
                ].map((color) => (
                  <TouchableOpacity
                    key={color}
                    style={[
                      styles.colorCircle,
                      { backgroundColor: color },
                      tempMealColor === color && styles.colorCircleActive,
                    ]}
                    onPress={() => setTempMealColor(color)}
                  >
                    {tempMealColor === color && (
                      <Check size={14} color="#fff" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.editLabel}>ÍCONE</Text>
              <View style={styles.iconPalette}>
                {Object.keys(AVAILABLE_ICONS).map((iconName) => {
                  const IconComp = (AVAILABLE_ICONS as any)[iconName];
                  const isActive = tempMealIcon === iconName;
                  return (
                    <TouchableOpacity
                      key={iconName}
                      style={[
                        styles.iconCircle,
                        isActive && {
                          backgroundColor: tempMealColor + "22",
                          borderColor: tempMealColor,
                        },
                      ]}
                      onPress={() => setTempMealIcon(iconName)}
                    >
                      <IconComp
                        size={20}
                        color={
                          isActive ? tempMealColor : theme.colors.textMuted
                        }
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.deleteMealBtn}
                  onPress={() => {
                    if (mealEditKey) {
                      deleteMeal(mealEditKey);
                      setMealEditKey(null);
                    }
                  }}
                >
                  <Trash2 size={16} color={theme.colors.error} />
                </TouchableOpacity>

                <View
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    justifyContent: "flex-end",
                    gap: 12,
                  }}
                >
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setMealEditKey(null)}
                  >
                    <Text style={styles.cancelTxt}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.confirmBtn}
                    onPress={confirmMealEdit}
                  >
                    <Check size={16} color="#fff" strokeWidth={2.5} />
                    <Text style={styles.confirmTxt}>Salvar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* Exercise Edit Modal */}
      <Modal visible={exerciseEditVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setExerciseEditVisible(false)}
          />
          <Animated.View
            style={[
              styles.modalSheet,
              {
                paddingBottom: insets.bottom + 16,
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
              <Text style={styles.modalTitle}>Adicionar Exercício</Text>
              <Text style={styles.modalSubtitle}>Nova atividade</Text>

              <View style={styles.exerciseGrid}>
                {["Musculação", "Bicicleta", "Corrida", "Caminhada"].map(
                  (exType) => {
                    const isActive =
                      tempExerciseName.toLowerCase() === exType.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={exType}
                        style={[
                          styles.exerciseTypeBtn,
                          isActive && styles.exerciseTypeBtnActive,
                        ]}
                        onPress={() => setTempExerciseName(exType)}
                      >
                        <Text
                          style={[
                            styles.exerciseTypeBtnText,
                            isActive && styles.exerciseTypeBtnTextActive,
                          ]}
                        >
                          {exType}
                        </Text>
                      </TouchableOpacity>
                    );
                  },
                )}
              </View>

              <View style={styles.editFieldRow}>
                <TextInput
                  style={styles.editInput}
                  value={tempExerciseName}
                  onChangeText={setTempExerciseName}
                  placeholder="Ou digite outra atividade..."
                  placeholderTextColor={theme.colors.textMuted}
                  autoComplete="off"
                  textContentType="none"
                />
              </View>

              <View style={[styles.editFieldRow, { marginTop: 16 }]}>
                <Text style={styles.editLabel}>CALORIAS GASTAS</Text>
                <View style={[styles.gramRow, { marginBottom: 0 }]}>
                  <TextInput
                    style={styles.gramInput}
                    keyboardType="numeric"
                    value={tempExerciseCals}
                    onChangeText={setTempExerciseCals}
                    maxLength={4}
                    autoComplete="off"
                    textContentType="none"
                  />
                  <Text style={styles.gramUnit}>kcal</Text>
                </View>
              </View>

              <View style={[styles.modalActions, { marginTop: 24 }]}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setExerciseEditVisible(false)}
                >
                  <Text style={styles.cancelTxt}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmBtn}
                  onPress={confirmExerciseEdit}
                >
                  <Check size={16} color="#fff" strokeWidth={2.5} />
                  <Text style={styles.confirmTxt}>Salvar</Text>
                </TouchableOpacity>
              </View>

            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* Fasting Detail Modal */}

      <FastingDetailModal
        visible={isFastingModalVisible}
        onClose={() => setIsFastingModalVisible(false)}
      />
    </View>
  );
}


function getStyles(theme: any) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: theme.spacing.m,
      paddingTop: 12,
    },

    // ── Header ──
    dashboardHeader: {
      marginBottom: theme.spacing.l,
      paddingTop: theme.spacing.s,
    },
    userRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 4,
      marginBottom: theme.spacing.l,
    },
    greetingHeader: {
      fontSize: theme.fontSize.xxl,
      fontWeight: "900",
      color: theme.colors.text,
      letterSpacing: -0.5,
    },
    dateHeader: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textMuted,
      marginTop: 2,
      fontWeight: "600",
    },
    dateToggleBtn: {
      paddingVertical: 4,
    },
    dateTextRow: {
      flexDirection: "row",
      alignItems: "center",
    },
    dateStripContainer: {
      marginHorizontal: -theme.spacing.m,
    },
    dateStrip: {
      paddingHorizontal: theme.spacing.m,
      gap: 10,
      paddingBottom: 4,
    },
    dateCard: {
      width: 58,
      height: 72,
      borderRadius: 18,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      alignItems: "center",
      justifyContent: "center",
    },
    dateCardActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 4,
    },
    dayName: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.textMuted,
      marginBottom: 4,
    },
    dayNameActive: {
      color: "rgba(255,255,255,0.8)",
    },
    dayNum: {
      fontSize: 18,
      fontWeight: "800",
      color: theme.colors.text,
    },
    dayNumActive: {
      color: "#fff",
    },
    activeDot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: "#fff",
      marginTop: 4,
      position: "absolute",
      bottom: 8,
    },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      color: theme.colors.background,
      fontSize: 16,
      fontWeight: "800",
    },

    // ── Ring Card ──
    ringCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      paddingHorizontal: theme.spacing.m,
      paddingVertical: theme.spacing.l,
      alignItems: "center",
      marginBottom: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    macroRow: {
      flexDirection: "row",
      marginTop: theme.spacing.l,
      width: "100%",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },

    // ── Section ──
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: theme.spacing.s,
      marginTop: 4,
    },
    sectionTitle: {
      fontSize: theme.fontSize.l,
      fontWeight: "700",
      color: theme.colors.text,
    },
    sectionActionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    sectionAction: {
      fontSize: theme.fontSize.s,
      color: theme.colors.primary,
      fontWeight: "600",
    },

    // ── Meal Card ──
    mealCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      marginBottom: theme.spacing.m,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    mealHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: theme.spacing.m,
    },
    mealLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    mealIconBg: {
      width: 42,
      height: 42,
      borderRadius: theme.borderRadius.m,
      alignItems: "center",
      justifyContent: "center",
    },
    mealTitle: {
      fontSize: theme.fontSize.m,
      fontWeight: "700",
      color: theme.colors.text,
    },
    mealSubtitle: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    mealRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    calsBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.borderRadius.full,
    },
    calsBadgeText: {
      fontSize: theme.fontSize.xs,
      fontWeight: "700",
    },
    addMealBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },

    // ── Food Items ──
    foodList: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderLight,
      paddingHorizontal: theme.spacing.m,
    },
    foodRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderLight,
    },
    foodLeft: { flex: 1 },
    foodName: {
      fontSize: theme.fontSize.m,
      color: theme.colors.text,
      fontWeight: "500",
    },
    foodDetail: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    foodRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginLeft: 8,
    },
    foodCals: {
      fontSize: theme.fontSize.s,
      fontWeight: "700",
      color: theme.colors.text,
    },
    actionBtn: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },

    // ── Edit Modal ──
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.7)",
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
    previewValue: {
      fontSize: theme.fontSize.l,
      fontWeight: "800",
    },
    previewUnit: {
      fontSize: 10,
      color: theme.colors.textMuted,
      marginTop: -2,
    },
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
    // ── Meal Edit Fields ──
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
    colorPalette: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      marginBottom: theme.spacing.xl,
      marginTop: 8,
    },
    colorCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "transparent",
    },
    colorCircleActive: {
      borderColor: "#fff",
    },

    // ── Exercise Modal Buttons ──
    exerciseGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: 10,
      marginBottom: theme.spacing.m,
    },
    exerciseTypeBtn: {
      width: "48%",
      height: 48,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surfaceSelected,
    },
    exerciseTypeBtnActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + "15",
    },
    exerciseTypeBtnText: {
      color: theme.colors.textMuted,
      fontSize: theme.fontSize.m,
      fontWeight: "600",
    },
    exerciseTypeBtnTextActive: {
      color: theme.colors.primary,
    },

    // ── Water Tracking ──
    waterCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    waterHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    waterInfo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    waterIconBg: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    waterTitle: {
      fontSize: 22,
      fontWeight: "900",
      color: theme.colors.text,
    },
    waterUnit: {
      fontSize: 14,
      fontWeight: "600",
      color: theme.colors.textMuted,
    },
    waterSubtitle: {
      fontSize: 12,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    waterActions: {
      flexDirection: "row",
      gap: 8,
    },
    waterBtn: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceSelected,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 10,
      gap: 4,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    waterBtnSmall: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    waterBtnText: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.text,
    },
    waterProgressTrack: {
      height: 6,
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: 3,
      overflow: "hidden",
    },
    waterProgressFill: {
      height: "100%",
      backgroundColor: theme.colors.secondary,
      borderRadius: 3,
    },
    iconPalette: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      marginBottom: theme.spacing.xl,
      marginTop: 8,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      backgroundColor: theme.colors.surfaceSelected,
    },
    deleteMealBtn: {
      width: 48,
      height: 48,
      borderRadius: theme.borderRadius.m,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.error + "20",
    },
    // ── SnackBar ──
    snackBar: {
      position: "absolute",
      left: 16,
      right: 16,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      paddingHorizontal: 16,
      paddingVertical: 12,
      gap: 10,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      shadowColor: "#000",
      shadowOpacity: 0.25,
      shadowRadius: 10,
      elevation: 8,
    },
    snackText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "500",
      color: theme.colors.text,
    },
    snackUndoBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: theme.colors.primary,
      borderRadius: 8,
    },
    snackUndoText: {
      fontSize: 12,
      fontWeight: "700",
      color: "#fff",
    },
  });
}
