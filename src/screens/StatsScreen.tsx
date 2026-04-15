import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  CalendarDays,
  Droplet,
  Flame,
  TrendingDown,
  TrendingUp,
  Zap,
  FileText,
} from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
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
// Main Screen
// ─────────────────────────────────────────
export default function StatsScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { targets } = useMacros();
  const styles = getStyles(theme);

  const [period, setPeriod] = useState<Period>("7D");
  const [loading, setLoading] = useState(true);
  const [historyData, setHistoryData] = useState<DayData[]>([]);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [userName, setUserName] = useState("Usuário");

  useEffect(() => {
    AsyncStorage.getItem('user_profile').then(res => {
       if (res) {
          const profile = JSON.parse(res);
          if (profile.name) setUserName(profile.name);
       }
    })
  }, []);

  const handleExportPDF = async () => {
    try {
       setGeneratingPDF(true);
       const { generateWeeklyPDF } = await import("../utils/pdfGenerator");
       await generateWeeklyPDF({
          historyData,
          targets,
          userName,
          totalPeriodDays: period === "7D" ? 7 : period === "15D" ? 15 : 30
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
    const dates = buildDateRange(p);

    const results: DayData[] = await Promise.all(
      dates.map(async (date) => {
        const key = toKey(date);
        try {
          const raw = await AsyncStorage.getItem(`daily_${key}`);
          let calories = 0;
          let mealsDetail: any[] = [];
          if (raw) {
            const mealsObj = JSON.parse(raw);
            Object.keys(mealsObj).forEach((mealKey: string) => {
              const foods = mealsObj[mealKey] as any[];
              if (foods && foods.length > 0) {
                 mealsDetail.push({
                   mealKey,
                   foods: foods.map(f => ({ name: f.name || f.foodName, amountGrams: f.amountGrams, calories: Math.ceil((f.calories || f.caloriesPer100 || 0) * (f.amountGrams / 100)) }))
                 });
              }
              foods.forEach((f: any) => {
                const cals = f.calories !== undefined ? f.calories : Math.ceil((f.caloriesPer100 || 0) * (f.amountGrams / 100));
                calories += cals;
              });
            });
          }
          
          const rawWater = await AsyncStorage.getItem(`daily_water_${key}`);
          const water = rawWater ? parseInt(rawWater, 10) || 0 : 0;
          
          let exercises = 0;
          try {
            const rawEx = await AsyncStorage.getItem(`daily_exercises_${key}`);
            if (rawEx) {
               const exs = JSON.parse(rawEx);
               exs.forEach((e: any) => {
                  exercises += e.calories || 0;
               });
            }
          } catch {}

          const dayOfWeek = date.getDay();
          const label =
            p === "7D"
              ? WEEK_LABELS[dayOfWeek]
              : `${date.getDate()}/${date.getMonth() + 1}`;
          return { dateKey: key, label, calories, water, exercises, mealsDetail };
        } catch {
          return {
            dateKey: key,
            label: WEEK_LABELS[date.getDay()],
            calories: 0,
            water: 0,
            exercises: 0,
            mealsDetail: []
          };
        }
      })
    );

    setHistoryData(results);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadHistory(period);
  }, [period, loadHistory]);

  // ── Derived stats ─────────────────────────
  const daysWithData = historyData.filter((d) => d.calories > 0 || d.water > 0);
  const totalCalories = historyData.reduce((s, d) => s + d.calories, 0);
  const totalWater = historyData.reduce((s, d) => s + d.water, 0);
  
  const activeDaysCount = historyData.filter(d => d.calories > 0).length;
  const avgCalories = activeDaysCount > 0 ? Math.round(totalCalories / activeDaysCount) : 0;
  
  const waterDaysCount = historyData.filter(d => d.water > 0).length;
  const avgWater = waterDaysCount > 0 ? Math.round(totalWater / waterDaysCount) : 0;

  const weeklyBalance = historyData.reduce(
    (s, d) => s + (d.calories > 0 ? (d.calories - (targets.calories + d.exercises)) : 0),
    0
  );
  
  const daysOnTarget = historyData.filter(
    (d) => d.calories > 0 && Math.abs(d.calories - (targets.calories + d.exercises)) <= (targets.calories + d.exercises) * 0.08
  ).length;
  
  const consistency =
    historyData.length > 0
      ? Math.round((activeDaysCount / historyData.length) * 100)
      : 0;

  const PERIODS: Period[] = ["7D", "15D", "30D"];

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={theme.colors.background} />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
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
                  <Text style={styles.chartCardTitle}>Saldo vs. Meta</Text>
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
              <WeeklyBalanceLine data={historyData} target={targets.calories} />
            </View>
          </>
        )}
      </ScrollView>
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
});
}
