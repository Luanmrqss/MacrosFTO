import AsyncStorage from "@react-native-async-storage/async-storage";
import { Flame, Pizza, RotateCcw, Sparkles, TrendingDown, TrendingUp } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useMacros } from "../context/MacrosContext";
import { useTheme } from "../context/ThemeContext";
import { getLocalDateString } from "../utils/dateUtils";

interface FreeMealCardProps {
  // Pass meals or exercise updates to trigger recalculation
  triggerCalc?: any;
}

export default function FreeMealCard({ triggerCalc }: FreeMealCardProps) {
  const { theme } = useTheme();
  const { targets } = useMacros();
  const styles = getStyles(theme);

  const [loading, setLoading] = useState(true);
  const [weeklyBalance, setWeeklyBalance] = useState<number>(0);
  const [activeDays, setActiveDays] = useState<number>(0);
  const [decision, setDecision] = useState<"yes" | "no" | null>(null);
  const [showTestMode, setShowTestMode] = useState(false);
  const [isTestActive, setIsTestActive] = useState(false);

  // Get Friday of the current week (Monday-Sunday cycle)
  const getFridayOfCurrentWeek = (date: Date = new Date()): string => {
    const result = new Date(date);
    const day = result.getDay();
    // 0 is Sunday, 1 is Monday, ..., 6 is Saturday.
    // If today is Sunday (0), the Friday was 2 days ago (-2).
    // If today is Saturday (6), the Friday was 1 day ago (-1).
    // If today is Monday (1), the Friday is 4 days ahead (+4).
    const diff = 5 - (day === 0 ? 7 : day);
    result.setDate(result.getDate() + diff);
    return getLocalDateString(result);
  };

  const fridayDate = getFridayOfCurrentWeek();
  const decisionKey = `free_meal_decision_${fridayDate}`;

  // Get Monday to Friday date keys for the current week
  const getWeekDaysUpToFriday = (fridayDateStr: string): string[] => {
    const [y, m, d] = fridayDateStr.split("-").map(Number);
    const friday = new Date(Date.UTC(y, m - 1, d));
    const dates: string[] = [];
    // Subtract 4 to 0 days to get Mon, Tue, Wed, Thu, Fri
    for (let i = 4; i >= 0; i--) {
      const day = new Date(friday);
      day.setUTCDate(friday.getUTCDate() - i);
      const year = day.getUTCFullYear();
      const month = String(day.getUTCMonth() + 1).padStart(2, "0");
      const date = String(day.getUTCDate()).padStart(2, "0");
      dates.push(`${year}-${month}-${date}`);
    }
    return dates;
  };

  // Determine if prompt should be visible
  const checkTimeVisibility = (): boolean => {
    if (isTestActive) return true;

    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 is Sunday, 5 is Friday, 6 is Saturday
    const hour = now.getHours();

    // Visible on Friday from 18:00 onwards, and all day Saturday and Sunday
    return (dayOfWeek === 5 && hour >= 18) || dayOfWeek === 6 || dayOfWeek === 0;
  };

  const isVisible = checkTimeVisibility();

  // Load decision and calculate weekly balance
  const loadData = async () => {
    try {
      setLoading(true);

      // 1. Load user decision
      const savedDecision = await AsyncStorage.getItem(decisionKey);
      setDecision(savedDecision as "yes" | "no" | null);

      // 2. Load profile to compute maintenance calories
      const storedProfile = await AsyncStorage.getItem("user_profile");
      let maintenance = targets.calories;

      if (storedProfile) {
        const profile = JSON.parse(storedProfile);
        const weight = parseFloat(profile.weightKg);
        const height = parseFloat(profile.heightCm);
        const age = parseInt(profile.age);

        if (weight && height && age) {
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

      // 3. Compute calorie balance for Mon-Fri
      const weekDates = getWeekDaysUpToFriday(fridayDate);
      let balanceSum = 0;
      let loggedDays = 0;

      for (const dateKey of weekDates) {
        const dailyRaw = await AsyncStorage.getItem(`daily_${dateKey}`);
        if (dailyRaw) {
          // Parse meals to get total calories consumed
          const dailyMeals = JSON.parse(dailyRaw);
          let consumed = 0;
          Object.values(dailyMeals).forEach((mealFoods: any) => {
            if (Array.isArray(mealFoods)) {
              mealFoods.forEach((f) => {
                const amount = f.amountGrams || 0;
                const cals =
                  f.calories !== undefined
                    ? f.calories
                    : Math.ceil((f.caloriesPer100 || 0) * (amount / 100));
                consumed += cals;
              });
            }
          });

          // Fetch exercises
          let exerciseCals = 0;
          const exercisesRaw = await AsyncStorage.getItem(`daily_exercises_${dateKey}`);
          if (exercisesRaw) {
            const exs = JSON.parse(exercisesRaw);
            if (Array.isArray(exs)) {
              exs.forEach((e) => {
                exerciseCals += e.calories || 0;
              });
            }
          }

          // Balance for the day = consumed - (maintenance + exercises)
          const dayBalance = consumed - (maintenance + exerciseCals);
          balanceSum += dayBalance;
          loggedDays++;
        }
      }

      setWeeklyBalance(balanceSum);
      setActiveDays(loggedDays);
    } catch (e) {
      console.error("[FreeMealCard] loadData error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [triggerCalc, isTestActive, decisionKey]);

  // Handle decisions
  const handleDecision = async (choice: "yes" | "no") => {
    try {
      setDecision(choice);
      await AsyncStorage.setItem(decisionKey, choice);
    } catch (e) {
      console.error("Failed to save decision", e);
    }
  };

  const handleReset = async () => {
    try {
      setDecision(null);
      await AsyncStorage.removeItem(decisionKey);
    } catch (e) {
      console.error("Failed to reset decision", e);
    }
  };

  if (!isVisible) {
    // Hidden during Mon-Thu, but show a tiny toggle in development/testing if user is long pressing somewhere
    // Or we can just render null. Render null is correct.
    return null;
  }

  const isDeficit = weeklyBalance <= 0;

  return (
    <View style={styles.card}>
      {/* Dev Toggle Button */}
      <View style={styles.devToggleRow}>
        <TouchableOpacity
          onPress={() => setIsTestActive(!isTestActive)}
          style={[styles.devBtn, isTestActive && styles.devBtnActive]}
          activeOpacity={0.7}
        >
          <Text style={styles.devBtnText}>
            {isTestActive ? "Mock Ativo (Sexta 18:00)" : "Testar Tela"}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
          <Text style={styles.loaderText}>Processando saldo semanal...</Text>
        </View>
      ) : (
        <>
          {decision === null && (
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
                    {weeklyBalance.toLocaleString()}
                  </Text>
                  <Text style={styles.balanceUnit}>kcal</Text>
                </View>
              </View>

              <Text style={styles.description}>
                {isDeficit
                  ? `Parabéns! Você acumulou um déficit físico de ${Math.abs(weeklyBalance).toLocaleString()} kcal nos últimos ${activeDays} dias registrados. Quer fazer uma refeição livre neste final de semana?`
                  : `Você registrou um saldo positivo de ${weeklyBalance.toLocaleString()} kcal nesta semana. Deseja realizar uma refeição livre mesmo assim ou prefere manter o foco?`}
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

          {decision === "yes" && (
            <View style={styles.content}>
              <View style={styles.headerRow}>
                <View style={[styles.iconBg, { backgroundColor: "#FBBF24" + "22" }]}>
                  <Pizza size={22} color="#FBBF24" />
                </View>
                <View style={styles.headerTexts}>
                  <Text style={[styles.title, { color: "#FBBF24" }]}>Refeição Livre Autorizada! 🎉</Text>
                  <Text style={styles.subtitle}>Saldo até Sexta: {weeklyBalance.toLocaleString()} kcal</Text>
                </View>
              </View>

              <Text style={styles.descriptionSelected}>
                Aproveite o seu momento! Você trabalhou duro esta semana e o seu déficit de{" "}
                <Text style={{ fontWeight: "700", color: theme.colors.success }}>
                  {Math.abs(weeklyBalance).toLocaleString()} kcal
                </Text>{" "}
                lhe dá margem para curtir sem culpa. Lembre-se de voltar ao plano no próximo horário! 🍕✨
              </Text>

              <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.7}>
                <RotateCcw size={12} color={theme.colors.textMuted} style={{ marginRight: 4 }} />
                <Text style={styles.resetText}>Alterar Decisão</Text>
              </TouchableOpacity>
            </View>
          )}

          {decision === "no" && (
            <View style={styles.content}>
              <View style={styles.headerRow}>
                <View style={[styles.iconBg, { backgroundColor: theme.colors.success + "22" }]}>
                  <Sparkles size={22} color={theme.colors.success} />
                </View>
                <View style={styles.headerTexts}>
                  <Text style={[styles.title, { color: theme.colors.success }]}>Foco Total Mantido! 💪</Text>
                  <Text style={styles.subtitle}>Saldo até Sexta: {weeklyBalance.toLocaleString()} kcal</Text>
                </View>
              </View>

              <Text style={styles.descriptionSelected}>
                Sensacional! Você optou por manter o foco total de 100% no plano esta semana. Seu saldo físico de{" "}
                <Text style={{ fontWeight: "700", color: theme.colors.success }}>
                  {Math.abs(weeklyBalance).toLocaleString()} kcal
                </Text>{" "}
                será totalmente convertido em resultados rápidos e sólidos. Continue firme! 🚀🔥
              </Text>

              <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.7}>
                <RotateCcw size={12} color={theme.colors.textMuted} style={{ marginRight: 4 }} />
                <Text style={styles.resetText}>Alterar Decisão</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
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
