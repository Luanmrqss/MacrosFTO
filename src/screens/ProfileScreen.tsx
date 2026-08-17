import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Flame, Percent, Ruler, Settings, Weight, Timer, ChevronRight } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";



import { RootStackParamList } from "../../App";
import { useMacros } from "../context/MacrosContext";
import { useTheme } from "../context/ThemeContext";
import { theme as legacyTheme } from "../styles/theme";
import { SettingsService } from "../database/services/SettingsService";
import { useFasting, FASTING_PROTOCOLS } from "../context/FastingContext";
import FastingDetailModal from "../components/FastingDetailModal";


const { width } = Dimensions.get("window");

interface ProfileData {
  name: string;
  weightKg: string;
  heightCm: string;
  bodyFat?: string;
}

export default function ProfileScreen() {
  const { theme, themeName, setTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { targets, adjustedTargets, exerciseCalories, meals, weightHistory } = useMacros();
  const { isFastingEnabled, toggleFastingEnabled, selectedProtocol, changeProtocol, activeFast } = useFasting();
  const [isFastingModalVisible, setIsFastingModalVisible] = useState(false);
  const styles = getStyles(theme);
  const [profile, setProfile] = useState<ProfileData>({

    name: "Usuário",
    weightKg: "--",
    heightCm: "--",
    bodyFat: "--",
  });

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      loadProfile();
    });
    return unsubscribe;
  }, [navigation]);

  const loadProfile = async () => {
    try {
      const stored = await SettingsService.getSetting("user_profile");
      if (stored) {
        const data = JSON.parse(stored);
        setProfile({
          name: data.name || "Usuário",
          weightKg: data.weightKg || "--",
          heightCm: data.heightCm || "--",
          bodyFat: data.bodyFat || "14.2", // Mocking body fat if not set
        });
      }
    } catch (e) {
      console.error("ProfileScreen: failed to load profile", e);
    }
  };

  // Calculate daily totals
  const eaten = Object.values(meals)
    .flat()
    .reduce(
      (acc, f) => ({
        calories: acc.calories + (f.calories || 0),
        protein: acc.protein + (f.protein || 0),
        carbs: acc.carbs + (f.carbs || 0),
        fat: acc.fat + (f.fat || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );

  const calProgress = Math.min(eaten.calories / adjustedTargets.calories, 1);

  // Weights for graph (last 7 recorded weights)
  const displayHistory = weightHistory.slice(-7);
  const weightData =
    displayHistory.length > 0
      ? displayHistory.map((h) => h.weight)
      : [parseFloat(profile.weightKg.replace(',', '.')) || 0];

  const chartLabels =
    displayHistory.length > 0
      ? displayHistory.map((h) => {
          const d = new Date(h.date + "T00:00:00");
          return `${d.getDate()}/${d.getMonth() + 1}`;
        })
      : ["-", "-", "-", "-", "-", "-", "-"];

  const chartHeight = 120;
  const chartWidth = width - 64; // Padding
  
  // Safe min/max calculation to avoid NaN
  const validWeights = weightData.filter(w => !isNaN(w) && w > 0);
  const maxWeight = validWeights.length > 0 ? Math.max(...validWeights) + 0.5 : 1;
  const minWeight = validWeights.length > 0 ? Math.min(...validWeights) - 0.5 : 0;
  const range = maxWeight > minWeight ? maxWeight - minWeight : 1;

  const points = weightData.map((w, i) => {
    const val = isNaN(w) ? minWeight : w;
    return {
      x: weightData.length > 1
          ? (i * chartWidth) / (weightData.length - 1)
          : chartWidth / 2,
      y: chartHeight - ((val - minWeight) * chartHeight) / range,
    };
  });

  const d =
    weightData.length > 1
      ? `M ${points.map((p) => `${p.x},${p.y}`).join(" L ")}`
      : "";

  const weightChange =
    weightHistory.length >= 2
      ? (
          weightHistory[weightHistory.length - 1].weight -
          weightHistory[0].weight
        ).toFixed(1)
      : "0.0";

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return "??";
    const first = parts[0][0];
    const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
    return (first + last).toUpperCase();
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 100,
          paddingHorizontal: theme.spacing.m,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Perfil</Text>
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => navigation.navigate("EditProfile")}
          >
            <Settings color={theme.colors.text} size={24} />
          </TouchableOpacity>
        </View>

        {/* User Info */}
        <View style={styles.userSection}>
          <View style={styles.avatarGlow}>
            <View style={styles.avatarBorder}>
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>
                  {getInitials(profile.name)}
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.userName}>{profile.name}</Text>
        </View>

        {/* Current Stats */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Estatísticas Atuais</Text>
        </View>
        <View style={styles.statsRow}>
          <StatCard
            label="PESO"
            value={profile.weightKg}
            unit="kg"
            icon={<Weight size={16} color={theme.colors.textMuted} />}
          />
          <StatCard
            label="ALTURA"
            value={profile.heightCm}
            unit="cm"
            icon={<Ruler size={16} color={theme.colors.textMuted} />}
          />
          <StatCard
            label="GORDURA"
            value={profile.bodyFat || "--"}
            unit="%"
            icon={<Percent size={16} color={theme.colors.textMuted} />}
          />
        </View>

        {/* Weight Progress Graph */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Progresso de Peso</Text>
          <Text style={styles.weightChange}>
            {parseFloat(weightChange) <= 0 ? "" : "+"}
            {weightChange}kg no total
          </Text>
        </View>
        <View style={styles.chartContainer}>
          <Svg height={chartHeight} width={chartWidth}>
            <Defs>
              <LinearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0"
                  stopColor={theme.colors.primary}
                  stopOpacity="1"
                />
                <Stop
                  offset="1"
                  stopColor={theme.colors.primary}
                  stopOpacity="0.5"
                />
              </LinearGradient>
            </Defs>

            {/* Horizontal Grid Lines */}
            {[0, 0.5, 1].map((r) => (
              <Path
                key={r}
                d={`M 0,${r * chartHeight} L ${chartWidth},${r * chartHeight}`}
                stroke={theme.colors.borderLight}
                strokeWidth="1"
                strokeDasharray="4,4"
              />
            ))}

            <Path
              d={d}
              fill="none"
              stroke={theme.colors.primary}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((p, i) => (
              <Circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="4"
                fill={theme.colors.primary}
                stroke={theme.colors.background}
                strokeWidth="2"
              />
            ))}
          </Svg>
          <View style={styles.chartLabels}>
            {chartLabels.map((label, i) => (
              <Text key={i} style={styles.chartDayLabel}>
                {label}
              </Text>
            ))}
          </View>
        </View>

        {/* Daily Targets */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Metas Diárias</Text>
        </View>

        {/* Calories Card */}
        <View style={styles.targetCard}>
          <View style={styles.targetCardHeader}>
            <View style={styles.targetIconCircle}>
              <Flame size={18} color={theme.colors.primary} />
            </View>
            <Text style={styles.targetCardTitle}>Calorias Diárias</Text>
            <View style={styles.targetStats}>
              <Text style={styles.targetValue}>
                {eaten.calories.toLocaleString()}
              </Text>
              <Text style={styles.targetUnit}>
                {" "}
                / {adjustedTargets.calories} kcal{" "}
                {exerciseCalories > 0 && `(+${exerciseCalories} ex)`}
              </Text>
            </View>
          </View>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${calProgress * 100}%` },
              ]}
            />
          </View>
        </View>

        {/* Macro Ratio Card */}
        <View style={styles.targetCard}>
          <View style={styles.targetCardHeader}>
            <Text style={styles.targetCardTitle}>Proporção de Macros</Text>
            <Text style={styles.macroRatioText}>
              {Math.round(
                ((adjustedTargets.protein * 4) / adjustedTargets.calories) * 100,
              )}
              % /{" "}
              {Math.round(
                ((adjustedTargets.carbs * 4) / adjustedTargets.calories) * 100,
              )}
              % /{" "}
              {Math.round(
                ((adjustedTargets.fat * 9) / adjustedTargets.calories) * 100,
              )}
              %
            </Text>
          </View>

          <View style={styles.multiBarContainer}>
            <View
              style={[
                styles.multiBarSegment,
                {
                  flex: adjustedTargets.protein * 4,
                  backgroundColor: theme.colors.protein,
                  borderTopLeftRadius: 8,
                  borderBottomLeftRadius: 8,
                },
              ]}
            />
            <View style={styles.multiBarGap} />
            <View
              style={[
                styles.multiBarSegment,
                {
                  flex: adjustedTargets.carbs * 4,
                  backgroundColor: theme.colors.carbs,
                },
              ]}
            />
            <View style={styles.multiBarGap} />
            <View
              style={[
                styles.multiBarSegment,
                {
                  flex: adjustedTargets.fat * 9,
                  backgroundColor: theme.colors.fat,
                  borderTopRightRadius: 8,
                  borderBottomRightRadius: 8,
                },
              ]}
            />
          </View>

          <View style={styles.macroLegend}>
            <LegendItem color={theme.colors.protein} label="Proteinas" />
            <LegendItem color={theme.colors.carbs} label="Carboidratos" />
            <LegendItem color={theme.colors.fat} label="Gorduras" />
          </View>
        </View>

      </ScrollView>
    </View>


  );
}

function StatCard({
  label,
  value,
  unit,
  icon,
}: {
  label: string;
  value: string;
  unit: string;
  icon: React.ReactNode;
}) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statUnit}>{unit}</Text>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: theme.spacing.xl,
  },
  headerTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: "800",
    color: theme.colors.text,
    letterSpacing: -0.5,
  },
  settingsBtn: {
    padding: 8,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
  },
  userSection: {
    alignItems: "center",
    marginBottom: theme.spacing.xl,
  },
  avatarGlow: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 2,
    borderColor: theme.colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  avatarBorder: {
    width: 94,
    height: 94,
    borderRadius: 47,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    padding: 4,
  },
  avatarPlaceholder: {
    flex: 1,
    borderRadius: 45,
    backgroundColor: theme.colors.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    fontSize: 32,
    fontWeight: "800",
    color: theme.colors.primary,
    letterSpacing: 1,
  },
  userName: {
    fontSize: 28,
    fontWeight: "900",
    color: theme.colors.text,
    letterSpacing: -0.5,
  },
  userSubtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 12,
    marginTop: theme.spacing.m,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.text,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: theme.spacing.m,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: theme.colors.textSecondary,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.text,
  },
  statUnit: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  chartContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: theme.spacing.m,
  },
  chartLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  chartDayLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: theme.colors.textSecondary,
  },
  weightChange: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.colors.secondary, // Blueish in mockup
  },
  targetCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  targetCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  targetIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: theme.colors.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  targetCardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.text,
  },
  targetStats: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  targetValue: {
    fontSize: 18,
    fontWeight: "800",
    color: theme.colors.text,
  },
  targetUnit: {
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: theme.colors.primary,
    borderRadius: 4,
  },
  macroRatioText: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.text,
  },
  multiBarContainer: {
    flexDirection: "row",
    height: 12,
    marginBottom: 16,
  },
  multiBarSegment: {
    height: "100%",
  },
  multiBarGap: {
    width: 4,
  },
  macroLegend: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontWeight: "500",
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  fastingHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fastingSubtitle: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  fastingOptionsBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight || "rgba(255,255,255,0.08)",
  },
  fastingProtocolRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  fastingProtocolLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.text,
  },
  protocolBadgesRow: {
    flexDirection: "row",
    gap: 6,
  },
  protoBadge: {
    backgroundColor: theme.colors.surfaceSelected || "#2A2A3D",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  protoBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: theme.colors.textSecondary,
  },
  openFastingDetailBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.colors.surfaceSelected || "#2A2A3D",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  openFastingDetailBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.primary,
  },
});
}

