import { SettingsService } from "../database/services/SettingsService";
import { DiaryService } from "../database/services/DiaryService";
import { MealService } from "../database/services/MealService";

import {
  Brain,
  CalendarDays,
  Droplet,
  Flame,
  FileText,
  Scale,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { useMacros } from "../context/MacrosContext";
import { useTheme } from "../context/ThemeContext";
import {
  MAX_ADJUSTMENT_CYCLES,
  useMetabolismEngine,
} from "../hooks/useMetabolismEngine";
import { WeightPoint } from "../services/metabolismService";
import { theme as legacyTheme } from "../styles/theme";
import { getLocalDateString } from "../utils/dateUtils";

const { width } = Dimensions.get("window");
const CHART_H = 140;
const CHART_W = width - 64; // 16px padding each side + 16px inside card

type Period = "7D" | "15D" | "30D";

interface DayData {
  dateKey: string; // YYYY-MM-DD
  label: string; // "Seg", "17/3", etc.
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  water: number;
  exercises: number;
  mealsDetail?: any[];
}

// ─────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────
function subtractDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
}

function toKey(date: Date): string {
  return getLocalDateString(date);
}

const WEEK_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function buildDateRange(period: Period): Date[] {
  const today = new Date();
  const count = period === "7D" ? 7 : period === "15D" ? 15 : 30;
  return Array.from({ length: count }, (_, i) =>
    subtractDays(today, count - 1 - i)
  );
}

// ─────────────────────────────────────────
// Bar Chart (calorias 7 dias)
// ─────────────────────────────────────────
function CaloriesBarChart({
  data,
  target,
}: {
  data: DayData[];
  target: number;
}) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const displayData = data.slice(-7);

  // Calculate net calories (Consumo - Exercícios) for plotting
  const getNet = (d: DayData) => Math.max(0, d.calories - d.exercises);

  const maxVal = Math.max(...displayData.map(getNet), target, 1);
  const barW = (CHART_W - (displayData.length - 1) * 6) / displayData.length;
  const targetY = CHART_H - (target / maxVal) * CHART_H;

  return (
    <View style={styles.chartBox}>
      <Svg height={CHART_H + 28} width={CHART_W}>
        <Defs>
          <LinearGradient id="barHit" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.colors.primary} stopOpacity="1" />
            <Stop
              offset="1"
              stopColor={theme.colors.primary}
              stopOpacity="0.4"
            />
          </LinearGradient>
          <LinearGradient id="barMiss" x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset="0"
              stopColor={theme.colors.textMuted}
              stopOpacity="0.6"
            />
            <Stop
              offset="1"
              stopColor={theme.colors.textMuted}
              stopOpacity="0.2"
            />
          </LinearGradient>
        </Defs>

        {/* Target line */}
        <Line
          x1={0}
          y1={targetY}
          x2={CHART_W}
          y2={targetY}
          stroke={theme.colors.calories}
          strokeWidth={1.5}
          strokeDasharray="5,4"
        />
        <SvgText
          x={CHART_W - 2}
          y={targetY - 4}
          fontSize={9}
          fill={theme.colors.calories}
          textAnchor="end"
        >
          meta
        </SvgText>

        {/* Bars */}
        {displayData.map((d, i) => {
          const hasData = d.calories > 0;
          const netCals = getNet(d);
          const barH = hasData ? Math.max((netCals / maxVal) * CHART_H, 2) : 2;
          const x = i * (barW + 6);
          const y = CHART_H - barH;
          const dayTarget = target + d.exercises;
          const hit = d.calories >= dayTarget * 0.92;
          return (
            <React.Fragment key={d.dateKey}>
              <Rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={5}
                fill={hasData ? (hit ? "url(#barHit)" : "url(#barMiss)") : theme.colors.surfaceElevated}
              />
              <SvgText
                x={x + barW / 2}
                y={CHART_H + 14}
                fontSize={9}
                fontWeight="700"
                fill={theme.colors.textSecondary}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

// ─────────────────────────────────────────
// Water Bar Chart
// ─────────────────────────────────────────
function WaterBarChart({
  data,
  target,
}: {
  data: DayData[];
  target: number;
}) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const displayData = data.slice(-7);
  const maxVal = Math.max(...displayData.map((d) => d.water), target, 1);
  const barW = (CHART_W - (displayData.length - 1) * 6) / displayData.length;
  const targetY = CHART_H - (target / maxVal) * CHART_H;

  return (
    <View style={styles.chartBox}>
      <Svg height={CHART_H + 28} width={CHART_W}>
        <Defs>
          <LinearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.colors.secondary} stopOpacity="1" />
            <Stop offset="1" stopColor={theme.colors.secondary} stopOpacity="0.3" />
          </LinearGradient>
        </Defs>

        {/* Target line */}
        <Line
          x1={0}
          y1={targetY}
          x2={CHART_W}
          y2={targetY}
          stroke={theme.colors.secondary}
          strokeWidth={1.5}
          strokeDasharray="5,4"
        />

        {/* Bars */}
        {displayData.map((d, i) => {
          const hasData = d.water > 0;
          const barH = hasData ? Math.max((d.water / maxVal) * CHART_H, 2) : 2;
          const x = i * (barW + 6);
          const y = CHART_H - barH;
          return (
            <React.Fragment key={d.dateKey}>
              <Rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={5}
                fill={hasData ? "url(#waterGrad)" : theme.colors.surfaceElevated}
              />
              <SvgText
                x={x + barW / 2}
                y={CHART_H + 14}
                fontSize={9}
                fontWeight="700"
                fill={theme.colors.textSecondary}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

// ─────────────────────────────────────────
// Weekly Balance Chart (line)
// ─────────────────────────────────────────
function WeeklyBalanceLine({ data, target }: { data: DayData[]; target: number }) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const displayData = data.slice(-7);
  // daily balance = calories - (target + exercises)
  const balances = displayData.map((d) => d.calories - (target + d.exercises));
  const midY = CHART_H / 2;

  // Cumulative balance for line chart (only counting days with data)
  const cumulative: number[] = [];
  displayData.reduce((acc, d, i) => {
    const dailyBal = d.calories > 0 ? d.calories - (target + d.exercises) : 0;
    cumulative[i] = acc + dailyBal;
    return acc + dailyBal;
  }, 0);

  const absMax = Math.max(...cumulative.map(Math.abs), 1);
  const points = cumulative.map((v, i) => ({
    x:
      displayData.length > 1
        ? (i * CHART_W) / (displayData.length - 1)
        : CHART_W / 2,
    y: midY - (v / absMax) * midY * 0.85,
  }));

  const pathD =
    points.length > 1
      ? `M ${points.map((p) => `${p.x},${p.y}`).join(" L ")}`
      : "";

  const isDeficit = cumulative[cumulative.length - 1] <= 0;

  return (
    <View style={styles.chartBox}>
      <Svg height={CHART_H + 28} width={CHART_W}>
        <Defs>
          <LinearGradient id="lineGradD" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.colors.success} stopOpacity="1" />
            <Stop
              offset="1"
              stopColor={theme.colors.success}
              stopOpacity="0.1"
            />
          </LinearGradient>
          <LinearGradient id="lineGradS" x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset="0"
              stopColor={theme.colors.calories}
              stopOpacity="0.1"
            />
            <Stop
              offset="1"
              stopColor={theme.colors.calories}
              stopOpacity="1"
            />
          </LinearGradient>
        </Defs>

        {/* Zero axis */}
        <Line
          x1={0}
          y1={midY}
          x2={CHART_W}
          y2={midY}
          stroke={theme.colors.borderLight}
          strokeWidth={1}
          strokeDasharray="4,4"
        />

        {/* Gradient fill under/over zero */}
        {points.length > 1 && (
          <Path
            d={`${pathD} L ${points[points.length - 1].x},${midY} L ${points[0].x},${midY} Z`}
            fill={isDeficit ? "url(#lineGradD)" : "url(#lineGradS)"}
            opacity={0.35}
          />
        )}

        {/* Line */}
        <Path
          d={pathD}
          fill="none"
          stroke={isDeficit ? theme.colors.success : theme.colors.calories}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Labels */}
        {displayData.map((d, i) => {
          const x =
            displayData.length > 1
              ? (i * CHART_W) / (displayData.length - 1)
              : CHART_W / 2;
          return (
            <SvgText
              key={d.dateKey}
              x={x}
              y={CHART_H + 14}
              fontSize={9}
              fontWeight="700"
              fill={theme.colors.textSecondary}
              textAnchor="middle"
            >
              {d.label}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}

// ─────────────────────────────────────────
// Weight EMA Chart
// ─────────────────────────────────────────
function WeightEMAChart({ points }: { points: WeightPoint[] }) {
  const { theme } = useTheme();
  const styles = getStyles(theme);

  if (points.length < 2) {
    return (
      <View style={[styles.chartBox, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.s }}>
          Poucas pesagens para exibir gráfico
        </Text>
      </View>
    );
  }

  const displayPoints = points.slice(-30);
  const rawWeights = displayPoints.map((p) => p.weight);
  const emaWeights = displayPoints.map((p) => p.ema ?? p.weight);
  const allVals = [...rawWeights, ...emaWeights];
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const range = Math.max(maxVal - minVal, 0.5);
  const pad = 8;
  const plotH = CHART_H - pad * 2;
  const n = displayPoints.length;

  const toX = (i: number) =>
    n > 1 ? (i * CHART_W) / (n - 1) : CHART_W / 2;
  const toY = (v: number) =>
    pad + plotH - ((v - minVal) / range) * plotH;

  const rawPath = displayPoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i)},${toY(p.weight)}`)
    .join(" ");

  const emaPath = displayPoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(i)},${toY(p.ema ?? p.weight)}`)
    .join(" ");

  return (
    <View style={styles.chartBox}>
      <Svg height={CHART_H + 28} width={CHART_W}>
        {/* Raw weight — dashed grey */}
        <Path
          d={rawPath}
          fill="none"
          stroke={theme.colors.textMuted}
          strokeWidth={1.2}
          strokeDasharray="4,4"
          strokeLinecap="round"
        />
        {/* EMA curve — solid primary */}
        <Path
          d={emaPath}
          fill="none"
          stroke={theme.colors.primary}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Dots on measurement days */}
        {displayPoints.map((p, i) => (
          <Circle
            key={p.date}
            cx={toX(i)}
            cy={toY(p.weight)}
            r={3}
            fill={theme.colors.textMuted}
          />
        ))}
        {/* X-axis labels: first and last */}
        {[0, n - 1].map((i) => (
          <SvgText
            key={i}
            x={toX(i)}
            y={CHART_H + 18}
            fontSize={9}
            fontWeight="700"
            fill={theme.colors.textSecondary}
            textAnchor={i === 0 ? "start" : "end"}
          >
            {displayPoints[i].date.slice(5)}
          </SvgText>
        ))}
      </Svg>
      <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 16, height: 2, backgroundColor: theme.colors.textMuted }} />
          <Text style={{ fontSize: 10, color: theme.colors.textMuted }}>Peso real</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 16, height: 2, backgroundColor: theme.colors.primary }} />
          <Text style={{ fontSize: 10, color: theme.colors.textMuted }}>Média móvel (EMA)</Text>
        </View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────
export default function StatsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { 
    targets, 
    setTargets, 
    metabolismEnabled, 
    weightHistory, 
    addWeightEntry,
    mealMetadata 
  } = useMacros();
  const styles = getStyles(theme);

  const [period, setPeriod] = useState<Period>("7D");
  const [loading, setLoading] = useState(true);
  const [historyData, setHistoryData] = useState<DayData[]>([]);
  const [fullDailyCalories, setFullDailyCalories] = useState<Record<string, number>>({});
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [userName, setUserName] = useState("Usuário");
  const [profile, setProfile] = useState<any>(null);

  // ── Weight entry state ──────────────────────────────────────────
  const [weightInput, setWeightInput] = useState("");
  const [weightSaved, setWeightSaved] = useState(false);

  useEffect(() => {
    SettingsService.getSetting('user_profile').then(res => {
       if (res) {
          try {
            const parsed = JSON.parse(res);
            setProfile(parsed);
            if (parsed.name) setUserName(parsed.name);
          } catch (e) {
            console.error("StatsScreen: profile parse error", e);
          }
       }
    })
  }, []);

  // ── Metabolism engine ──────────────────────────────────────────
  const metabolism = useMetabolismEngine(fullDailyCalories, targets.calories);

  const maintenanceCalories = useMemo(() => {
    if (metabolismEnabled && metabolism.analysis?.estimatedTDEE) {
      return metabolism.analysis.estimatedTDEE;
    }

    if (profile) {
      const weight = parseFloat(String(profile.weightKg || "").replace(",", "."));
      const height = parseFloat(String(profile.heightCm || "").replace(",", "."));
      const age = parseInt(String(profile.age || ""), 10);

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
        return Math.ceil(bmr * factor);
      }
    }

    return targets.calories;
  }, [profile, metabolismEnabled, metabolism.analysis?.estimatedTDEE, targets.calories]);

  const handleExportPDF = async () => {
    try {
       setGeneratingPDF(true);
       const { generateWeeklyPDF } = await import("../utils/pdfGenerator");
       const lw = metabolism.weightHistory.length > 0 ? metabolism.weightHistory[metabolism.weightHistory.length - 1].weight : null;
       await generateWeeklyPDF({
          historyData,
          targets,
          maintenanceCalories,
          userName,
          totalPeriodDays: period === "7D" ? 7 : period === "15D" ? 15 : 30,
          consistency,
          metabolismAnalysis: metabolism.analysis,
          metabolismEnabled: metabolism.enabled,
          cycleCount: metabolism.cycleCount,
          lastWeight: lw,
          mealMetadata, 
       });
    } catch (e) {
       console.error("PDF Fail", e);
    } finally {
       setGeneratingPDF(false);
    }
  };
  // ── Load historical data ──────────────────
  const loadHistory = useCallback(async (p: Period) => {
    setLoading(true);
    // Sempre carrega 30 dias internamente para a Engine Metabólica funcionar
    const dates = buildDateRange("30D");

    const results: DayData[] = await Promise.all(
      dates.map(async (date) => {
        const key = toKey(date);
        try {
          const eatenFoods = await DiaryService.getEatenFoods(key);
          let calories = 0;
          let protein = 0;
          let carbs = 0;
          let fat = 0;

          // Group by category for PDF
          const mealsGrouped: Record<string, any> = {};

          eatenFoods.forEach((f) => {
            const amount = f.amountGrams || 0;
            const cals = Math.ceil((f.caloriesPer100 || 0) * (amount / 100));
            const prot = Math.round(((f.proteinPer100 || 0) * amount) / 100);
            const carb = Math.round(((f.carbsPer100 || 0) * amount) / 100);
            const fat_val = Math.round(((f.fatPer100 || 0) * amount) / 100);

            // Exclude Free Meal from calorie and macro totals (Requested behavior)
            if (f.mealCategoryId !== "free_meal") {
              calories += cals;
              protein += prot;
              carbs += carb;
              fat += fat_val;
            }

            if (!mealsGrouped[f.mealCategoryId]) {
              mealsGrouped[f.mealCategoryId] = {
                mealKey: f.mealCategoryId,
                foods: []
              };
            }
            mealsGrouped[f.mealCategoryId].foods.push({
              name: f.foodName,
              amountGrams: amount,
              calories: cals,
              protein: prot,
              carbs: carb,
              fat: fat_val
            });
          });

          const water = await DiaryService.getWaterIntake(key);

          let exercises = 0;
          const dailyExercises = await DiaryService.getExercises(key);
          dailyExercises.forEach((e) => {
            exercises += e.calories || 0;
          });

          const dayOfWeek = date.getDay();
          const label =
            p === "7D"
              ? WEEK_LABELS[dayOfWeek]
              : `${date.getDate()}/${date.getMonth() + 1}`;

          return { 
            dateKey: key, 
            label, 
            calories, 
            protein, 
            carbs, 
            fat, 
            water, 
            exercises, 
            mealsDetail: Object.values(mealsGrouped)
          };
        } catch (e) {
          console.error("Stats: failed to load for day", key, e);
          return {
            dateKey: key,
            label: WEEK_LABELS[date.getDay()],
            calories: 0,
            protein: 0,
            carbs: 0,
            fat: 0,
            water: 0,
            exercises: 0,
            mealsDetail: []
          };
        }
      })
    );

    // Mapa completo de 30 dias para a engine metabólica
    const map: Record<string, number> = {};
    results.forEach((d) => {
      if (d.calories > 0) map[d.dateKey] = d.calories;
    });
    setFullDailyCalories(map);

    // Filtra o histórico visual apenas para o período selecionado
    const pCount = p === "7D" ? 7 : p === "15D" ? 15 : 30;
    setHistoryData(results.slice(-pCount));

    setLoading(false);
  }, []);

  useEffect(() => {
    loadHistory(period);
  }, [period, loadHistory]);

  // ── Derived stats ─────────────────────────
  const todayKey = getLocalDateString();
  const historyExcludingToday = historyData.filter(d => d.dateKey !== todayKey);
  
  const daysWithData = historyData.filter((d) => d.calories > 0 || d.water > 0);
  const totalCalories = historyData.reduce((s, d) => s + d.calories, 0);
  const totalWater = historyData.reduce((s, d) => s + d.water, 0);
  
  // Use historyExcludingToday for averages and balance to avoid partial data from today
  const activeDaysExToday = historyExcludingToday.filter(d => d.calories > 0);
  const activeDaysCount = activeDaysExToday.length;
  const totalCaloriesExToday = activeDaysExToday.reduce((s, d) => s + d.calories, 0);
  const avgCalories = activeDaysCount > 0 ? Math.round(totalCaloriesExToday / activeDaysCount) : 0;
  
  const waterDaysExToday = historyExcludingToday.filter(d => d.water > 0);
  const waterDaysCount = waterDaysExToday.length;
  const totalWaterExToday = waterDaysExToday.reduce((s, d) => s + d.water, 0);
  const avgWater = waterDaysCount > 0 ? Math.round(totalWaterExToday / waterDaysCount) : 0;

  const weeklyBalance = historyExcludingToday.reduce(
    (s, d) => s + (d.calories > 0 ? (d.calories - (maintenanceCalories + d.exercises)) : 0),
    0
  );
  
  // Consistency still includes today as a potential logged day
  const totalActiveDaysCount = historyData.filter(d => d.calories > 0).length;
  const consistency =
    historyData.length > 0
      ? Math.round((totalActiveDaysCount / historyData.length) * 100)
      : 0;

  const daysOnTarget = historyData.filter(
    (d) => d.calories > 0 && Math.abs(d.calories - (targets.calories + d.exercises)) <= (targets.calories + d.exercises) * 0.08
  ).length;

  // ── Weight entry handler ────────────────────────────────────────
  const handleSaveWeight = async () => {
    const kg = parseFloat(weightInput.replace(",", "."));
    if (isNaN(kg) || kg < 20 || kg > 500) return;
    const today = getLocalDateString();
    await addWeightEntry(today, kg);
    await metabolism.addWeightEntry(today, kg);
    setWeightInput("");
    setWeightSaved(true);
    setTimeout(() => setWeightSaved(false), 2000);
  };

  const PERIODS: Period[] = ["7D", "15D", "30D"];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={theme.colors.background} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={insets.top}
      >
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 100 },
        ]}
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Estatísticas</Text>
            <Text style={styles.headerSub}>Análise do seu progresso</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity 
              style={[styles.headerIcon, { backgroundColor: theme.colors.surface }]}
              onPress={handleExportPDF}
              disabled={generatingPDF}
            >
              {generatingPDF ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <FileText size={22} color={theme.colors.primary} strokeWidth={2} />}
            </TouchableOpacity>
            <View style={styles.headerIcon}>
              <CalendarDays
                size={22}
                color={theme.colors.primary}
                strokeWidth={2}
              />
            </View>
          </View>
        </View>

        {/* ── Period Selector ── */}
        <View style={styles.periodRow}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.periodBtn, period === p && styles.periodBtnActive]}
              onPress={() => setPeriod(p)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.periodLabel,
                  period === p && styles.periodLabelActive,
                ]}
              >
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator color={theme.colors.primary} size="large" />
            <Text style={styles.loaderText}>Carregando dados...</Text>
          </View>
        ) : (
          <>
            {/* ── Seção 1: Visão Geral ── */}
            <Text style={styles.sectionTitle}>Visão Geral</Text>

            <View style={styles.overviewGrid}>
              {/* Avg calories */}
              <View style={[styles.overviewCard, { flex: 1 }]}>
                <View style={[styles.overviewIconBg, { backgroundColor: theme.colors.calories + "22" }]}>
                  <Flame size={18} color={theme.colors.calories} strokeWidth={2} />
                </View>
                <Text style={styles.overviewValue}>
                  {avgCalories > 0 ? avgCalories.toLocaleString() : "--"}
                </Text>
                <Text style={styles.overviewLabel}>Média diária</Text>
                <Text style={styles.overviewSub}>kcal/dia</Text>
              </View>

              {/* Water avg */}
              <View style={[styles.overviewCard, { flex: 1 }]}>
                <View style={[styles.overviewIconBg, { backgroundColor: theme.colors.secondary + "22" }]}>
                  <Droplet size={18} color={theme.colors.secondary} strokeWidth={2} />
                </View>
                <Text style={[styles.overviewValue, { color: theme.colors.secondary }]}>
                  {avgWater > 0 ? avgWater.toLocaleString() : "--"}
                </Text>
                <Text style={styles.overviewLabel}>Média Água</Text>
                <Text style={styles.overviewSub}>ml/dia</Text>
              </View>
            </View>

            {/* Weekly balance summary card */}
            <View style={styles.balanceSummaryCard}>
              {weeklyBalance <= 0 ? (
                <TrendingDown size={20} color={theme.colors.success} strokeWidth={2} />
              ) : (
                <TrendingUp size={20} color={theme.colors.calories} strokeWidth={2} />
              )}
              <View style={styles.balanceSummaryText}>
                <Text style={styles.balanceSummaryTitle}>
                  Balanço do período
                </Text>
                <Text style={styles.balanceSummaryDetail}>
                  {activeDaysCount} dias registrados • {consistency}% de consistência
                </Text>
              </View>
              <View style={styles.balanceSummaryRight}>
                <Text
                  style={[
                    styles.balanceSummaryValue,
                    {
                      color:
                        weeklyBalance <= 0
                          ? theme.colors.success
                          : theme.colors.calories,
                    },
                  ]}
                >
                  {weeklyBalance <= 0 ? "" : "+"}
                  {weeklyBalance.toLocaleString()}
                </Text>
                <Text style={styles.balanceSummaryUnit}>kcal</Text>
              </View>
            </View>

            {/* ── Seção 2: Calorias por dia ── */}
            <Text style={[styles.sectionTitle, { marginTop: theme.spacing.l }]}>
              Calorias por Dia
            </Text>
            <View style={styles.chartCard}>
              <View style={styles.chartCardHeader}>
                <View>
                  <Text style={styles.chartCardTitle}>Consumo diário</Text>
                  <Text style={styles.chartCardSub}>
                    Meta base:{" "}
                    <Text style={{ color: theme.colors.calories }}>
                      {targets.calories} kcal
                    </Text>
                  </Text>
                </View>
                <View style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: theme.colors.primary }]} />
                  <Text style={styles.legendTxt}>Na meta</Text>
                  <View style={[styles.legendDot, { backgroundColor: theme.colors.textMuted }]} />
                  <Text style={styles.legendTxt}>Abaixo</Text>
                </View>
              </View>
              <CaloriesBarChart data={historyData} target={targets.calories} />
            </View>

            {/* ── Seção Hydration History ── */}
            <Text style={[styles.sectionTitle, { marginTop: theme.spacing.l }]}>
              Histórico de Hidratação
            </Text>
            <View style={styles.chartCard}>
              <View style={styles.chartCardHeader}>
                <View>
                  <Text style={styles.chartCardTitle}>Consumo de Água</Text>
                  <Text style={styles.chartCardSub}>
                    Meta:{" "}
                    <Text style={{ color: theme.colors.secondary }}>
                      {targets.water} ml
                    </Text>
                  </Text>
                </View>
              </View>
              <WaterBarChart data={historyData} target={targets.water} />
            </View>

            {/* ── Seção 3: Balanço semanal ── */}
            <Text style={[styles.sectionTitle, { marginTop: theme.spacing.l }]}>
              Balanço Calórico Acumulado
            </Text>
            <View style={styles.chartCard}>
              <View style={styles.chartCardHeader}>
                <View>
                  <Text style={styles.chartCardTitle}>Saldo vs. Gasto</Text>
                  <Text style={styles.chartCardSub}>
                    Abaixo da linha = déficit 🎯
                  </Text>
                </View>
                <View style={styles.balanceBadge}>
                  <Text
                    style={[
                      styles.balanceBadgeText,
                      {
                        color:
                          weeklyBalance <= 0
                            ? theme.colors.success
                            : theme.colors.calories,
                      },
                    ]}
                  >
                    {weeklyBalance <= 0 ? "↓ Déficit" : "↑ Superávit"}
                  </Text>
                </View>
              </View>
              <WeeklyBalanceLine data={historyData} target={maintenanceCalories} />
            </View>

            {/* ── Seção Metabolismo ── */}
            {metabolismEnabled && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: theme.spacing.l }]}>
                  Metabolismo Adaptativo
                </Text>

                {/* Check-in banner (pós-snooze) */}
                {metabolism.shouldShowCheckinBanner && (
                  <View style={styles.checkinBanner}>
                    <Brain size={18} color={theme.colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.checkinBannerTitle}>Está na hora do check-in!</Text>
                      <Text style={styles.checkinBannerSub}>
                        Registre seu peso abaixo para atualizar a análise de metabolismo.
                      </Text>
                    </View>
                  </View>
                )}

                {/* Weight input card */}
                <View style={styles.chartCard}>
                  <View style={styles.chartCardHeader}>
                    <View>
                      <Text style={styles.chartCardTitle}>Registrar Peso</Text>
                      <Text style={styles.chartCardSub}>
                        {weightHistory.length > 0
                          ? `Última: ${weightHistory[weightHistory.length - 1].weight} kg em ${weightHistory[weightHistory.length - 1].date.slice(5).replace("-", "/")}`
                          : "Nenhum registro ainda"}
                      </Text>
                    </View>
                    <Scale size={20} color={theme.colors.primary} strokeWidth={2} />
                  </View>

                  <View style={styles.weightInputRow}>
                    <TextInput
                      style={styles.weightInput}
                      value={weightInput}
                      onChangeText={setWeightInput}
                      keyboardType="decimal-pad"
                      placeholder="70.5"
                      placeholderTextColor={theme.colors.textMuted}
                      maxLength={6}
                    />
                    <Text style={styles.weightInputUnit}>kg</Text>
                    <TouchableOpacity
                      style={[
                        styles.weightSaveBtn,
                        weightSaved && { backgroundColor: theme.colors.success },
                      ]}
                      onPress={handleSaveWeight}
                    >
                      <Text style={styles.weightSaveBtnText}>
                        {weightSaved ? "Salvo! ✅" : "Registrar"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Status cards */}
                {metabolism.analysis && (
                  <>
                    {/* Eligibility + progress */}
                    {!metabolism.analysis.isEligible ? (
                      <View style={styles.metabolismStatusCard}>
                        <Brain size={20} color={theme.colors.textMuted} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.metabolismStatusTitle}>Coletando dados...</Text>
                          <Text style={styles.metabolismStatusSub}>
                            {weightHistory.filter(w => {
                              const cutoff = new Date();
                              cutoff.setDate(cutoff.getDate() - 30);
                              return w.date >= cutoff.toISOString().split("T")[0];
                            }).length}/7 pesagens nos últimos 30 dias
                          </Text>
                        </View>
                      </View>
                    ) : metabolism.analysis.plateauDetected ? (
                      <View style={[styles.metabolismStatusCard, { borderColor: theme.colors.calories + '44' }]}>
                        <Text style={{ fontSize: 20 }}>⚠️</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.metabolismStatusTitle, { color: theme.colors.calories }]}>
                            Platô detectado
                          </Text>
                          <Text style={styles.metabolismStatusSub}>
                            Veja a sugestão de ajuste abaixo
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View style={[styles.metabolismStatusCard, { borderColor: theme.colors.success + '44' }]}>
                        <Text style={{ fontSize: 20 }}>🟢</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.metabolismStatusTitle, { color: theme.colors.success }]}>
                            No caminho certo
                          </Text>
                          <Text style={styles.metabolismStatusSub}>
                            {metabolism.analysis.weightDeltaKg !== null
                              ? `EMA: ${metabolism.analysis.weightDeltaKg > 0 ? '+' : ''}${metabolism.analysis.weightDeltaKg} kg nas últimas 7 pesagens`
                              : "Peso estável detectado"}
                          </Text>
                        </View>
                      </View>
                    )}

                    {/* TDEE estimate */}
                    <View style={styles.tdeeCard}>
                      <View style={styles.tdeeRow}>
                        <Text style={styles.tdeeLabel}>
                          {metabolism.analysis.estimatedTDEE
                            ? "TDEE estimado pelo app"
                            : "TDEE estimado (Mifflin)"}
                        </Text>
                        <Text style={styles.tdeeValue}>
                          ~{(metabolism.analysis.estimatedTDEE || maintenanceCalories).toLocaleString()} kcal
                        </Text>
                      </View>
                      {!metabolism.analysis.estimatedTDEE && (
                        <Text style={{ fontSize: 11, color: theme.colors.textMuted, marginTop: 4, marginBottom: 8, fontStyle: 'italic' }}>
                          Aguardando dados suficientes (pesagens + diário) para calcular o TDEE dinâmico do seu metabolismo.
                        </Text>
                      )}
                      <View style={styles.tdeeRow}>
                        <Text style={styles.tdeeLabel}>Meta atual</Text>
                        <Text style={[styles.tdeeValue, { color: theme.colors.textSecondary }]}>
                          {targets.calories.toLocaleString()} kcal
                        </Text>
                      </View>
                      {metabolism.cycleCount > 0 && (
                        <View style={styles.tdeeRow}>
                          <Text style={styles.tdeeLabel}>Ajustes aplicados</Text>
                          <Text style={[styles.tdeeValue, { color: theme.colors.primary }]}>
                            {metabolism.cycleCount}/{MAX_ADJUSTMENT_CYCLES}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* EMA weight chart */}
                    {metabolism.analysis.smoothedWeights.length >= 2 && (
                      <View style={styles.chartCard}>
                        <View style={styles.chartCardHeader}>
                          <View>
                            <Text style={styles.chartCardTitle}>Evolução do Peso</Text>
                            <Text style={styles.chartCardSub}>Real vs. Média suavizada (EMA)</Text>
                          </View>
                        </View>
                        <WeightEMAChart points={metabolism.analysis.smoothedWeights} />
                      </View>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Modal de Ajuste de Meta ── */}
      <Modal
        visible={metabolism.shouldShowModal}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.adjustModalSheet}>
            <View style={styles.adjustModalIcon}>
              <Brain size={32} color={theme.colors.primary} />
            </View>
            <Text style={styles.adjustModalTitle}>Análise de Metabolismo</Text>
            <Text style={styles.adjustModalBody}>
              Seu peso médio ficou estável nas últimas{" "}
              <Text style={{ color: theme.colors.primary, fontWeight: "700" }}>7 pesagens</Text>.
              Isso indica que seu corpo adaptou ao consumo atual.
            </Text>

            <View style={styles.adjustModalStats}>
              {metabolism.analysis?.estimatedTDEE && (
                <View style={styles.adjustStatRow}>
                  <Text style={styles.adjustStatLabel}>TDEE estimado</Text>
                  <Text style={styles.adjustStatValue}>
                    ~{metabolism.analysis.estimatedTDEE.toLocaleString()} kcal
                  </Text>
                </View>
              )}
              <View style={styles.adjustStatRow}>
                <Text style={styles.adjustStatLabel}>Meta atual</Text>
                <Text style={styles.adjustStatValue}>{targets.calories.toLocaleString()} kcal</Text>
              </View>
              <View style={[styles.adjustStatRow, { borderTopWidth: 1, borderTopColor: theme.colors.borderLight, marginTop: 8, paddingTop: 12 }]}>
                <Text style={[styles.adjustStatLabel, { color: theme.colors.primary }]}>Meta sugerida</Text>
                <Text style={[styles.adjustStatValue, { color: theme.colors.primary, fontSize: theme.fontSize.l }]}>
                  {metabolism.analysis?.suggestedCalories?.toLocaleString()} kcal ▼
                </Text>
              </View>
            </View>

            <Text style={styles.adjustCycleText}>
              Ajuste {metabolism.cycleCount + 1} de {MAX_ADJUSTMENT_CYCLES}
            </Text>

            <View style={styles.adjustModalActions}>
              <TouchableOpacity
                style={styles.adjustCancelBtn}
                onPress={metabolism.snoozeAdjustment}
              >
                <Text style={styles.adjustCancelText}>Agora Não</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.adjustConfirmBtn}
                onPress={() =>
                  metabolism.applyAdjustment(targets.calories, async (newCals) => {
                    await setTargets({
                      ...targets,
                      calories: newCals,
                    });
                  })
                }
              >
                <Text style={styles.adjustConfirmText}>Aplicar −150 kcal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
    backgroundColor: theme.colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },

  // ── Period Selector ──
  periodRow: {
    flexDirection: "row",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.full,
    padding: 4,
    marginBottom: theme.spacing.l,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: theme.borderRadius.full,
  },
  periodBtnActive: {
    backgroundColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  periodLabel: {
    fontSize: theme.fontSize.s,
    fontWeight: "700",
    color: theme.colors.textMuted,
  },
  periodLabelActive: {
    color: "#fff",
  },

  // ── Loader ──
  loaderBox: {
    alignItems: "center",
    paddingVertical: 60,
    gap: 12,
  },
  loaderText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.s,
  },

  // ── Section Title ──
  sectionTitle: {
    fontSize: theme.fontSize.l,
    fontWeight: "700",
    color: theme.colors.text,
    marginBottom: theme.spacing.s,
  },

  // ── Overview Grid ──
  overviewGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  overviewCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.l,
    padding: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    gap: 4,
  },
  overviewIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  overviewValue: {
    fontSize: 26,
    fontWeight: "900",
    color: theme.colors.text,
    letterSpacing: -1,
  },
  overviewLabel: {
    fontSize: theme.fontSize.s,
    fontWeight: "700",
    color: theme.colors.text,
  },
  overviewSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },

  // ── Balance Summary Card ──
  balanceSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.l,
    padding: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    gap: 12,
    marginBottom: 4,
  },
  balanceSummaryText: {
    flex: 1,
  },
  balanceSummaryTitle: {
    fontSize: theme.fontSize.m,
    fontWeight: "700",
    color: theme.colors.text,
  },
  balanceSummaryDetail: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  balanceSummaryRight: {
    alignItems: "flex-end",
  },
  balanceSummaryValue: {
    fontSize: theme.fontSize.xl,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  balanceSummaryUnit: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontWeight: "600",
  },

  // ── Chart Card ──
  chartCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.l,
    padding: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  chartCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: theme.spacing.m,
  },
  chartCardTitle: {
    fontSize: theme.fontSize.m,
    fontWeight: "700",
    color: theme.colors.text,
  },
  chartCardSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  chartBox: {
    alignItems: "center",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendTxt: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    marginRight: 4,
  },
  balanceBadge: {
    backgroundColor: theme.colors.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.borderRadius.full,
  },
  balanceBadgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: "800",
  },

  // ── Metabolism section ─────────────────────────────────────────
  checkinBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.colors.primaryGlow,
    borderWidth: 1,
    borderColor: theme.colors.primary + '33',
    borderRadius: theme.borderRadius.m,
    padding: theme.spacing.m,
    marginBottom: theme.spacing.m,
  },
  checkinBannerTitle: {
    fontSize: theme.fontSize.s,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  checkinBannerSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  weightInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  weightInput: {
    flex: 1,
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.m,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.colors.text,
    fontSize: theme.fontSize.l,
    fontWeight: "700",
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    textAlign: "center",
  },
  weightInputUnit: {
    fontSize: theme.fontSize.m,
    color: theme.colors.textSecondary,
    fontWeight: "600",
  },
  weightSaveBtn: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: theme.borderRadius.m,
  },
  weightSaveBtnText: {
    color: "#fff",
    fontSize: theme.fontSize.s,
    fontWeight: "700",
  },
  metabolismStatusCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.m,
    marginBottom: theme.spacing.m,
  },
  metabolismStatusTitle: {
    fontSize: theme.fontSize.m,
    fontWeight: "700",
    color: theme.colors.text,
  },
  metabolismStatusSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  tdeeCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing.m,
    marginBottom: theme.spacing.m,
    gap: 8,
  },
  tdeeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tdeeLabel: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textSecondary,
  },
  tdeeValue: {
    fontSize: theme.fontSize.m,
    fontWeight: "700",
    color: theme.colors.text,
  },

  // ── Adjustment Modal ──────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: theme.spacing.m,
  },
  adjustModalSheet: {
    width: "100%",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.l,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    alignItems: "center",
  },
  adjustModalIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  adjustModalTitle: {
    fontSize: theme.fontSize.xl,
    fontWeight: "800",
    color: theme.colors.text,
    marginBottom: 10,
    textAlign: "center",
  },
  adjustModalBody: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  adjustModalStats: {
    width: "100%",
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.borderRadius.m,
    padding: theme.spacing.m,
    marginBottom: 16,
    gap: 10,
  },
  adjustStatRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  adjustStatLabel: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textSecondary,
  },
  adjustStatValue: {
    fontSize: theme.fontSize.m,
    fontWeight: "700",
    color: theme.colors.text,
  },
  adjustCycleText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginBottom: 20,
  },
  adjustModalActions: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  adjustCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: theme.borderRadius.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    alignItems: "center",
  },
  adjustCancelText: {
    color: theme.colors.textSecondary,
    fontWeight: "700",
    fontSize: theme.fontSize.s,
  },
  adjustConfirmBtn: {
    flex: 1.5,
    paddingVertical: 14,
    borderRadius: theme.borderRadius.m,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  adjustConfirmText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: theme.fontSize.s,
  },
});
}
