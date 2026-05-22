import { Flame, Pizza, RotateCcw, Sparkles, TrendingDown, TrendingUp, Plus } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useMacros } from "../context/MacrosContext";
import { useTheme } from "../context/ThemeContext";
import { getLocalDateString } from "../utils/dateUtils";
import { SettingsService } from "../database/services/SettingsService";
import { DiaryService } from "../database/services/DiaryService";
import { useNavigation } from "@react-navigation/native";

interface FreeMealCardProps {
  // Pass meals or exercise updates to trigger recalculation
  triggerCalc?: any;
}

export default function FreeMealCard({ triggerCalc }: FreeMealCardProps) {
  const { theme } = useTheme();
  const { targets, currentDate } = useMacros();
  const navigation = useNavigation<any>();
  const styles = getStyles(theme);

  const [loading, setLoading] = useState(true);
  const [weeklyBalance, setWeeklyBalance] = useState<number>(0);
  const [activeDays, setActiveDays] = useState<number>(0);
  const [decision, setDecision] = useState<"yes" | "no" | null>(null);
  const [isTestActive, setIsTestActive] = useState(false);
  const [isLogged, setIsLogged] = useState(false);

  // Get Friday of the current week (Monday-Sunday cycle)
  const getFridayOfCurrentWeek = (date: Date = new Date()): string => {
    const result = new Date(date);
    const day = result.getDay();
    const diff = 5 - (day === 0 ? 7 : day);
    result.setDate(result.getDate() + diff);
    return getLocalDateString(result);
  };

  const fridayDate = getFridayOfCurrentWeek();
  const decisionKey = `free_meal_decision_${fridayDate}`;
  const viewCountKey = `free_meal_view_count_${fridayDate}`;

  const getWeekendDates = (fridayDateStr: string): string[] => {
    const [y, m, d] = fridayDateStr.split("-").map(Number);
    const friday = new Date(y, m - 1, d);
    const dates: string[] = [];
    for (let i = 0; i <= 2; i++) {
      const day = new Date(friday);
      day.setDate(friday.getDate() + i);
      dates.push(getLocalDateString(day));
    }
    return dates;
  };

  // Get Monday to Friday date keys for the current week
  const getWeekDaysUpToFriday = (fridayDateStr: string): string[] => {
    const [y, m, d] = fridayDateStr.split("-").map(Number);
    const friday = new Date(y, m - 1, d);
    const dates: string[] = [];
    for (let i = 4; i >= 0; i--) {
      const day = new Date(friday);
      day.setDate(friday.getDate() - i);
      dates.push(getLocalDateString(day));
    }
    return dates;
  };

  // Determine if prompt should be visible
  const checkTimeVisibility = (): boolean => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const hour = now.getHours();
    return (dayOfWeek === 5 && hour >= 16) || dayOfWeek === 6 || dayOfWeek === 0;
  };

  const isVisible = checkTimeVisibility() || isTestActive;

  // Track if this component has been "seen" in this session to increment count only once
  const [hasBeenCounted, setHasBeenCounted] = useState(false);
  const [sessionLimitReached, setSessionLimitReached] = useState(false);

  // Load decision and calculate weekly balance
  const loadData = async () => {
    try {
      setLoading(true);

      const savedDecision = await SettingsService.getSetting(decisionKey);
      setDecision(savedDecision as "yes" | "no" | null);

      // Session Limit Logic
      const viewCountStr = await SettingsService.getSetting(viewCountKey);
      const viewCount = parseInt(viewCountStr || "0");
      
      if (viewCount >= 3 && !savedDecision) {
        setSessionLimitReached(true);
      }

      if (!hasBeenCounted && isVisible && !isTestActive) {
        const newCount = viewCount + 1;
        await SettingsService.setSetting(viewCountKey, String(newCount));
        setHasBeenCounted(true);
        if (newCount > 3 && !savedDecision) {
          setSessionLimitReached(true);
        }
      }

      const storedProfile = await SettingsService.getSetting("user_profile");
      let maintenance = Number(targets.calories) || 2000;

      if (storedProfile) {
        try {
          const profile = JSON.parse(storedProfile);
          if (profile) {
            const weight = parseFloat(profile.weightKg);
            const height = parseFloat(profile.heightCm);
            const age = parseInt(profile.age);

            if (!isNaN(weight) && !isNaN(height) && !isNaN(age)) {
              const bmr =
                profile.sex === "male"
                  ? 10 * weight + 6.25 * height - 5 * age + 5
                  : 10 * weight + 6.25 * height - 5 * age - 161;

              const factors: Record<string, number> = {
                sedentary: 1.2,
                light: 1.375,
                moderate: 1.55,
                active: 1.725,
                veryActive: 1.9,
              };
              const factor = factors[profile.activityLevel] || 1.55;
              maintenance = Math.ceil(bmr * factor);
            }
          }
        } catch (parseErr) {
          console.error("[FreeMealCard] Profile parse error", parseErr);
        }
      }

      const weekDates = getWeekDaysUpToFriday(fridayDate);
      let balanceSum = 0;
      let loggedDays = 0;

      for (const dateKey of weekDates) {
        const dailyLog = await DiaryService.getDailyLog(dateKey);
        if (dailyLog) {
          const eatenFoods = await DiaryService.getEatenFoods(dateKey);
          let consumed = 0;
          if (Array.isArray(eatenFoods)) {
            eatenFoods.forEach((f) => {
              if (f.mealCategoryId === "free_meal") return;
              const amount = Number(f.amountGrams) || 0;
              const calsPer100 = Number(f.caloriesPer100) || 0;
              consumed += Math.ceil(calsPer100 * (amount / 100));
            });
          }

          let exerciseCals = 0;
          const dailyExercises = await DiaryService.getExercises(dateKey);
          if (Array.isArray(dailyExercises)) {
            dailyExercises.forEach((e) => {
              exerciseCals += Number(e.calories) || 0;
            });
          }

          balanceSum += consumed - (maintenance + exerciseCals);
          loggedDays++;
        }
      }

      setWeeklyBalance(isNaN(balanceSum) ? 0 : balanceSum);
      setActiveDays(loggedDays);

      // Check if logged in weekend
      const weekendDates = getWeekendDates(fridayDate);
      let logged = false;
      for (const d of weekendDates) {
        const foods = await DiaryService.getEatenFoods(d);
        if (foods.some(f => f.mealCategoryId === "free_meal")) {
          logged = true;
          break;
        }
      }
      setIsLogged(logged);

    } catch (e) {
      console.error("[FreeMealCard] loadData error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [triggerCalc, isTestActive, decisionKey, currentDate]);

  const handleDecision = async (choice: "yes" | "no") => {
    try {
      setDecision(choice);
      await SettingsService.setSetting(decisionKey, choice);
    } catch (e) {
      console.error("Failed to save decision", e);
    }
  };

  const handleReset = async () => {
    try {
      setDecision(null);
      await SettingsService.deleteSetting(decisionKey);
    } catch (e) {
      console.error("Failed to reset decision", e);
    }
  };

  const handleLog = () => {
    navigation.navigate("Search", { 
      mealKey: "free_meal", 
      mealName: "Refeição Livre" 
    });
  };

  if (!isVisible && !isTestActive) {
    return (
      <View style={{ marginBottom: theme.spacing.m, alignItems: 'center' }}>
        <TouchableOpacity
          onPress={() => setIsTestActive(true)}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: theme.borderRadius.s,
            backgroundColor: theme.colors.surfaceElevated,
            borderWidth: 1,
            borderColor: theme.colors.borderLight,
          }}
        >
          <Text style={{ fontSize: 10, color: theme.colors.textMuted, fontWeight: '700' }}>
            Testar Refeição Livre (Dev)
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Once logged, we don't show the prompt anymore in the main dashboard area
  if (isLogged && !isTestActive) return null;

  // If a decision is made, hide the top card. The list will handle showing the slot if "yes".
  if (decision && !isTestActive) return null;

  // If the user has seen it 3 times and hasn't made a decision, hide it to not pollute
  if (sessionLimitReached && !decision && !isTestActive) return null;

  const isDeficit = weeklyBalance <= 0;
  const absBalance = Math.abs(weeklyBalance || 0);

  return (
    <View style={styles.card}>
      <View style={styles.devToggleRow}>
        <TouchableOpacity
          onPress={() => setIsTestActive(!isTestActive)}
          style={[styles.devBtn, isTestActive && styles.devBtnActive]}
          activeOpacity={0.7}
        >
          <Text style={styles.devBtnText}>
            {isTestActive ? "Mock Ativo" : "Testar Tela"}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loaderText}>Processando saldo semanal...</Text>
        </View>
      ) : (
        <View style={styles.content}>
          <View style={styles.headerRow}>
            <View style={[styles.iconBg, { backgroundColor: theme.colors.primaryGlow }]}>
              <Pizza size={22} color={theme.colors.primary} />
            </View>
            <View style={styles.headerTexts}>
              <Text style={styles.title}>Refeição Livre da Semana?</Text>
              <Text style={styles.subtitle}>Balanço acumulado de Segunda a Sexta</Text>
            </View>
          </View>

          <View style={styles.balanceRow}>
            <View style={styles.balanceBadgeContainer}>
              {isDeficit ? (
                <View style={[styles.balanceBadge, { backgroundColor: theme.colors.success + "22" }]}>
                  <TrendingDown size={14} color={theme.colors.success} style={{ marginRight: 4 }} />
                  <Text style={[styles.balanceText, { color: theme.colors.success }]}>
                    Deficit Acumulado
                  </Text>
                </View>
              ) : (
                <View style={[styles.balanceBadge, { backgroundColor: theme.colors.calories + "22" }]}>
                  <TrendingUp size={14} color={theme.colors.calories} style={{ marginRight: 4 }} />
                  <Text style={[styles.balanceText, { color: theme.colors.calories }]}>
                    Superavit Acumulado
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.balanceValueContainer}>
              <Text style={[styles.balanceValue, { color: isDeficit ? theme.colors.success : theme.colors.calories }]}>
                {isDeficit ? "" : "+"}
                {(weeklyBalance || 0).toLocaleString()}
              </Text>
              <Text style={styles.balanceUnit}>kcal</Text>
            </View>
          </View>

          <Text style={styles.description}>
            {isDeficit
              ? `Parabéns! Você acumulou um déficit físico de ${absBalance.toLocaleString()} kcal nos últimos ${activeDays} dias registrados. Quer fazer uma refeição livre neste final de semana?`
              : `Você registrou um saldo positivo de ${(weeklyBalance || 0).toLocaleString()} kcal nesta semana. Deseja realizar uma refeição livre mesmo assim ou prefere manter o foco?`}
          </Text>

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: theme.colors.primary }]}
              onPress={() => handleDecision("yes")}
              activeOpacity={0.8}
            >
              <Pizza size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.btnText}>Sim, fazer! 🍕</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, { backgroundColor: theme.colors.surfaceElevated, borderWidth: 1, borderColor: theme.colors.borderLight }]}
              onPress={() => handleDecision("no")}
              activeOpacity={0.8}
            >
              <Flame size={16} color={theme.colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.btnText, { color: theme.colors.text }]}>Não, focar! 💪</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.m,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 3,
    },
    devToggleRow: {
      position: "absolute",
      top: 10,
      right: 10,
      zIndex: 10,
    },
    devBtn: {
      backgroundColor: theme.colors.surfaceElevated,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: theme.borderRadius.s,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    devBtnActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primaryGlow,
    },
    devBtnText: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.textSecondary,
    },
    loader: {
      paddingVertical: theme.spacing.l,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    loaderText: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textSecondary,
      fontWeight: "600",
    },
    content: {
      width: "100%",
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: theme.spacing.m,
      paddingRight: 60, // Avoid overlap with dev toggle button
    },
    iconBg: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginRight: theme.spacing.m,
    },
    headerTexts: {
      flex: 1,
      justifyContent: "center",
    },
    title: {
      fontSize: theme.fontSize.l,
      fontWeight: "800",
      color: theme.colors.text,
      letterSpacing: -0.5,
    },
    subtitle: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
      marginTop: 2,
    },
    balanceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.borderRadius.m,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    balanceBadgeContainer: {
      flexDirection: "row",
    },
    balanceBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: theme.borderRadius.s,
    },
    balanceText: {
      fontSize: theme.fontSize.s - 1,
      fontWeight: "700",
    },
    balanceValueContainer: {
      flexDirection: "row",
      alignItems: "baseline",
    },
    balanceValue: {
      fontSize: 24,
      fontWeight: "900",
      letterSpacing: -0.5,
    },
    balanceUnit: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
      marginLeft: 2,
      fontWeight: "600",
    },
    description: {
      fontSize: theme.fontSize.s + 1,
      color: theme.colors.textSecondary,
      lineHeight: 20,
      marginBottom: theme.spacing.m,
    },
    descriptionSelected: {
      fontSize: theme.fontSize.s + 1,
      color: theme.colors.textSecondary,
      lineHeight: 20,
      marginBottom: theme.spacing.m,
      backgroundColor: theme.colors.surfaceElevated,
      padding: theme.spacing.m,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    btnRow: {
      flexDirection: "row",
      gap: 12,
    },
    btn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      borderRadius: theme.borderRadius.m,
    },
    btnText: {
      fontSize: theme.fontSize.s + 1,
      fontWeight: "700",
      color: "#fff",
    },
    resetBtn: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-end",
      marginTop: 4,
      padding: 6,
    },
    resetText: {
      fontSize: theme.fontSize.xs,
      fontWeight: "600",
      color: theme.colors.textMuted,
    },
  });
}
