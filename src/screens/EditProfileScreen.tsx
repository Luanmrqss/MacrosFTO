import {
    Check,
    CheckCircle2,
    Copy,
    Database,
    Download,
    RefreshCw,
    Timer,
    Trash2,
    Upload
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useNavigation } from "@react-navigation/native";
import { SettingsService } from "../database/services/SettingsService";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMacros } from "../context/MacrosContext";
import { useTheme } from "../context/ThemeContext";
import { useFasting, FASTING_PROTOCOLS } from "../context/FastingContext";
import { getLocalDateString } from "../utils/dateUtils";

type Sex = "male" | "female";
type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "veryActive";
type Goal = "lose" | "maintain" | "gain";
type GoalIntensity = "easy" | "moderate" | "hard";

const ACTIVITY_LABELS: Record<
  ActivityLevel,
  { label: string; factor: number }
> = {
  sedentary: { label: "Sedentário (sem exercícios)", factor: 1.2 },
  light: { label: "Leve (1-3x por semana)", factor: 1.375 },
  moderate: { label: "Moderado (3-5x por semana)", factor: 1.55 },
  active: { label: "Ativo (6-7x por semana)", factor: 1.725 },
  veryActive: { label: "Muito Ativo (2x/dia ou trabalho físico)", factor: 1.9 },
};

const GOAL_LABELS: Record<
  Goal,
  { label: string; emoji: string; adjustment: number }
> = {
  lose: { label: "Perder Peso", emoji: "📉", adjustment: -500 },
  maintain: { label: "Manter", emoji: "⚖️", adjustment: 0 },
  gain: { label: "Ganhar Massa", emoji: "📈", adjustment: +500 },
};

const GOAL_INTENSITIES: Record<
  GoalIntensity,
  { label: string; description: string; factor: number }
> = {
  easy: { label: "Leve", description: "Mudança gradual", factor: 0.5 },
  moderate: { label: "Moderado", description: "Padrão (500kcal)", factor: 1.0 },
  hard: { label: "Intenso", description: "Mudança acelerada", factor: 1.5 },
};

interface ProfileData {
  name: string;
  sex: Sex;
  age: string;
  weightKg: string;
  heightCm: string;
  targetWeightKg: string;
  activityLevel: ActivityLevel;
  goal: Goal;
  goalIntensity: GoalIntensity;
  bodyFat: string;
  waterMl: string;
}

const DEFAULT_PROFILE: ProfileData = {
  name: "",
  sex: "male",
  age: "",
  weightKg: "",
  heightCm: "",
  targetWeightKg: "",
  activityLevel: "moderate",
  goal: "maintain",
  goalIntensity: "moderate",
  bodyFat: "",
  waterMl: "2500",
};

function calculateMifflinStJeor(profile: ProfileData): number | null {
  const weight = parseFloat(profile.weightKg);
  const height = parseFloat(profile.heightCm);
  const age = parseInt(profile.age);
  if (!weight || !height || !age) return null;

  const bmr =
    profile.sex === "male"
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * ACTIVITY_LABELS[profile.activityLevel].factor;

  if (profile.goal === "maintain") return Math.ceil(tdee);

  const baseAdjustment = GOAL_LABELS[profile.goal].adjustment;
  const intensity =
    GOAL_INTENSITIES[profile.goalIntensity || "moderate"].factor;
  const goalAdjustment = baseAdjustment * intensity;

  return Math.ceil(tdee + goalAdjustment);
}

export default function EditProfileScreen() {
  const { theme, themeName, setTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { setTargets, exportData, importData, showAlert, metabolismEnabled, setMetabolismEnabled } = useMacros();
  const { isFastingEnabled, toggleFastingEnabled, selectedProtocol, changeProtocol } = useFasting();
  const { styles, sectionStyles, inputStyles, macroInputStyles } =
    getStyles(theme);


  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [proteinRatio, setProteinRatio] = useState("30");
  const [carbsRatio, setCarbsRatio] = useState("45");
  const [fatRatio, setFatRatio] = useState("25");
  const [waterTarget, setWaterTarget] = useState("2500");
  const [saved, setSaved] = useState(false);

  const [backupModalVisible, setBackupModalVisible] = useState(false);
  const [backupString, setBackupString] = useState("");
  const [importMode, setImportMode] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      loadProfile();
    });
    loadProfile();
    return unsubscribe;
  }, [navigation]);

  const loadProfile = async () => {
    try {
      const stored = await SettingsService.getSetting("user_profile");
      if (stored) setProfile(JSON.parse(stored));

      const ratios = await SettingsService.getSetting("macro_ratios");
      if (ratios) {
        const { p, c, f } = JSON.parse(ratios);
        setProteinRatio(String(p));
        setCarbsRatio(String(c));
        setFatRatio(String(f));
      }

      const targetsStored = await SettingsService.getSetting("macro_targets");
      if (targetsStored) {
        const { water } = JSON.parse(targetsStored);
        if (water) {
          setWaterTarget(String(water));
          setProfile((p) => ({ ...p, waterMl: String(water) }));
        }
      }
    } catch (e) {
      console.error("ProfileScreen: failed to load", e);
    }
  };

  const estimatedCalories = calculateMifflinStJeor(profile);

  const handleExport = async () => {
    const data = await exportData();
    setBackupString(data);
    setImportMode(false);
    setBackupModalVisible(true);
    setCopied(false);
  };

  const handleExportDatabase = async () => {
    try {
      const dbUri = `${FileSystem.documentDirectory}SQLite/macrosfto.db`;
      const fileInfo = await FileSystem.getInfoAsync(dbUri);
      
      if (!fileInfo.exists) {
        showAlert("Erro", "Arquivo de banco de dados não encontrado.", "error");
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(dbUri, {
          mimeType: "application/x-sqlite3",
          dialogTitle: "Exportar Banco de Dados",
          UTI: "public.sqlite3",
        });
      } else {
        showAlert("Erro", "O compartilhamento não está disponível neste dispositivo.", "error");
      }
    } catch (e) {
      console.error("Export database error:", e);
      showAlert("Erro", "Não foi possível exportar o banco de dados.", "error");
    }
  };

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(backupString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      showAlert(
        "Erro",
        "Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.",
        "error",
      );
    }
  };

  const handleImportConfirm = async () => {
    if (!backupString.trim()) {
      showAlert(
        "Aviso",
        "Cole seu código de backup no campo de texto.",
        "warning",
      );
      return;
    }
    try {
      const ok = await importData(backupString);
      if (ok) {
        showAlert(
          "✅ Dados restaurados",
          "Seu perfil, histórico, metas e biblioteca foram recuperados com sucesso.",
          "success",
        );
        setBackupModalVisible(false);
        loadProfile();
      } else {
        showAlert(
          "❌ Falha na importação",
          "O código colado é inválido.",
          "error",
        );
      }
    } catch (e) {
      showAlert("Erro", "Ocorreu um problema ao processar o código.", "error");
    }
  };

  const handleSave = async () => {
    const p = parseInt(proteinRatio) || 0;
    const c = parseInt(carbsRatio) || 0;
    const f = parseInt(fatRatio) || 0;

    if (p + c + f !== 100) {
      showAlert(
        "Proporção inválida",
        `A soma deve ser 100%. Atual: ${p + c + f}%`,
        "warning",
      );
      return;
    }

    try {
      await SettingsService.setSetting("user_profile", JSON.stringify(profile));
      await SettingsService.setSetting("macro_ratios", JSON.stringify({ p, c, f }));

      const calories = estimatedCalories ?? 2000;
      await setTargets({
        calories,
        protein: Math.ceil((calories * p) / 100 / 4),
        carbs: Math.ceil((calories * c) / 100 / 4),
        fat: Math.ceil((calories * f) / 100 / 9),
        water: parseInt(waterTarget) || 2500,
      });

      const today = getLocalDateString();
      const weight = parseFloat(profile.weightKg);
      if (!isNaN(weight)) {
        await SettingsService.addWeightEntry(today, weight);
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      showAlert("✅ Perfil salvo!", "Suas metas foram atualizadas.", "success");
    } catch (e) {
      showAlert("Erro", "Não foi possível salvar.", "error");
    }
  };

  const update = <K extends keyof ProfileData>(key: K, value: ProfileData[K]) =>
    setProfile((prev) => ({ ...prev, [key]: value }));

  const totalRatio =
    (parseInt(proteinRatio) || 0) +
    (parseInt(carbsRatio) || 0) +
    (parseInt(fatRatio) || 0);
  const ratioOk = totalRatio === 100;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 16, paddingBottom: 100 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Meu Perfil</Text>
          <Text style={styles.pageSubtitle}>
            Configure suas metas e dados pessoais
          </Text>
        </View>

        <SectionCard title="👤 Identificação">
          <InputField
            label="Nome"
            placeholder="Seu nome"
            value={profile.name}
            onChangeText={(v) => update("name", v)}
          />
        </SectionCard>

        <SectionCard title="📏 Dados Corporais">
          <Text style={styles.fieldLabel}>SEXO</Text>
          <View style={styles.sexRow}>
            {(["male", "female"] as Sex[]).map((s) => (
              <TouchableOpacity
                key={s}
                style={[
                  styles.sexBtn,
                  profile.sex === s && styles.sexBtnActive,
                ]}
                onPress={() => update("sex", s)}
              >
                <Text style={styles.sexBtnIcon}>
                  {s === "male" ? "♂" : "♀"}
                </Text>
                <Text
                  style={[
                    styles.sexBtnLabel,
                    profile.sex === s && styles.sexBtnLabelActive,
                  ]}
                >
                  {s === "male" ? "Masculino" : "Feminino"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.threeCol}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Idade"
                placeholder="25"
                value={profile.age}
                onChangeText={(v) => update("age", v)}
                numeric
                unit="anos"
              />
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1 }}>
              <InputField
                label="Peso Atual"
                placeholder="70"
                value={profile.weightKg}
                onChangeText={(v) => update("weightKg", v)}
                numeric
                unit="kg"
              />
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1 }}>
              <InputField
                label="Altura"
                placeholder="175"
                value={profile.heightCm}
                onChangeText={(v) => update("heightCm", v)}
                numeric
                unit="cm"
              />
            </View>
          </View>

          <View style={styles.threeCol}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Peso Alvo"
                placeholder="65"
                value={profile.targetWeightKg}
                onChangeText={(v) => update("targetWeightKg", v)}
                numeric
                unit="kg"
              />
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1 }}>
              <InputField
                label="Body Fat"
                placeholder="15"
                value={profile.bodyFat || ""}
                onChangeText={(v) => update("bodyFat", v)}
                numeric
                unit="%"
              />
            </View>
          </View>
        </SectionCard>

        <SectionCard title="🏃 Nível de Atividade">
          {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => (
            <TouchableOpacity
              key={level}
              style={[
                styles.activityRow,
                profile.activityLevel === level && styles.activityRowActive,
              ]}
              onPress={() => update("activityLevel", level)}
            >
              <View
                style={[
                  styles.radioCircle,
                  profile.activityLevel === level && styles.radioFilled,
                ]}
              />
              <Text
                style={[
                  styles.activityLabel,
                  profile.activityLevel === level && styles.activityLabelActive,
                ]}
              >
                {ACTIVITY_LABELS[level].label}
              </Text>
              <Text style={styles.activityFactor}>
                ×{ACTIVITY_LABELS[level].factor}
              </Text>
            </TouchableOpacity>
          ))}
        </SectionCard>

        <SectionCard title="🎯 Objetivo">
          <View style={styles.goalRow}>
            {(Object.keys(GOAL_LABELS) as Goal[]).map((g) => (
              <TouchableOpacity
                key={g}
                style={[
                  styles.goalBtn,
                  profile.goal === g && styles.goalBtnActive,
                ]}
                onPress={() => update("goal", g)}
              >
                <Text style={styles.goalEmoji}>{GOAL_LABELS[g].emoji}</Text>
                <Text
                  style={[
                    styles.goalLabel,
                    profile.goal === g && styles.goalLabelActive,
                  ]}
                >
                  {GOAL_LABELS[g].label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {profile.goal !== "maintain" && (
            <View style={{ marginTop: 20 }}>
              <Text style={styles.fieldLabel}>INTENSIDADE DO OBJETIVO</Text>
              <View style={styles.intensityContainer}>
                {(Object.keys(GOAL_INTENSITIES) as GoalIntensity[]).map((i) => (
                  <TouchableOpacity
                    key={i}
                    style={[
                      styles.intensityBtn,
                      profile.goalIntensity === i && styles.intensityBtnActive,
                    ]}
                    onPress={() => update("goalIntensity", i)}
                  >
                    <Text
                      style={[
                        styles.intensityLabel,
                        profile.goalIntensity === i &&
                          styles.intensityLabelActive,
                      ]}
                    >
                      {GOAL_INTENSITIES[i].label}
                    </Text>
                    <Text style={styles.intensityDesc}>
                      {GOAL_INTENSITIES[i].description}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </SectionCard>

        {estimatedCalories !== null && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>
              ⚡ Estimativa Mifflin-St Jeor
            </Text>
            <Text style={styles.resultCalories}>
              {estimatedCalories.toLocaleString("pt-BR")}
            </Text>
            <Text style={styles.resultUnit}>kcal / dia recomendadas</Text>
            <View style={styles.resultDetails}>
              <Text style={styles.resultDetailText}>
                Objetivo:{" "}
                <Text style={{ color: theme.colors.primary }}>
                  {GOAL_LABELS[profile.goal].label}
                </Text>
              </Text>
              {profile.goal !== "maintain" && (
                <Text style={styles.resultDetailText}>
                  Intensidade:{" "}
                  <Text style={{ color: theme.colors.primary }}>
                    {
                      GOAL_INTENSITIES[profile.goalIntensity || "moderate"]
                        .label
                    }
                  </Text>
                </Text>
              )}
            </View>
          </View>
        )}

        <SectionCard title="🥗 Distribuição de Macros">
          <Text style={styles.macroHint}>
            A soma deve ser 100%. Atual:{" "}
            <Text
              style={{
                color: ratioOk ? theme.colors.success : theme.colors.error,
              }}
            >
              {totalRatio}%
            </Text>
          </Text>
          <View style={styles.macroRatioRow}>
            <MacroRatioInput
              label="Proteína"
              color={theme.colors.protein}
              value={proteinRatio}
              onChangeText={setProteinRatio}
            />
            <MacroRatioInput
              label="Carbs"
              color={theme.colors.carbs}
              value={carbsRatio}
              onChangeText={setCarbsRatio}
            />
            <MacroRatioInput
              label="Gordura"
              color={theme.colors.fat}
              value={fatRatio}
              onChangeText={setFatRatio}
            />
          </View>
        </SectionCard>

        <SectionCard title="💧 Hidratação">
          <Text style={styles.macroHint}>
            Recomendado: {Math.round((parseFloat(profile.weightKg) || 70) * 35)}
            ml (35ml/kg)
          </Text>
          <InputField
            label="Meta de Água"
            placeholder="2500"
            value={waterTarget}
            onChangeText={setWaterTarget}
            numeric
            unit="ml"
          />
        </SectionCard>


        <SectionCard title="⏱️ Jejum Intermitente">
          <View style={styles.metabolismRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: theme.colors.text }}>
                Habilitar Módulo de Jejum
              </Text>
              <Text style={[styles.metabolismDesc, { marginTop: 2, color: theme.colors.textMuted }]}>
                Exibe o cronômetro e acompanhamento metabólico na tela inicial.
              </Text>
            </View>
            <Switch
              value={isFastingEnabled}
              onValueChange={toggleFastingEnabled}
              trackColor={{
                false: theme.colors.surfaceElevated,
                true: theme.colors.primary + '88',
              }}
              thumbColor={isFastingEnabled ? theme.colors.primary : theme.colors.textMuted}
            />
          </View>

          {isFastingEnabled && (
            <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.colors.borderLight }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: theme.colors.text, marginBottom: 10 }}>
                Protocolo Padrão Preferido
              </Text>
              <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                {FASTING_PROTOCOLS.slice(0, 4).map((p) => {
                  const isSelected = selectedProtocol === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={{
                        backgroundColor: isSelected ? theme.colors.primary : theme.colors.surfaceElevated,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 10,
                      }}
                      onPress={() => changeProtocol(p.id)}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: isSelected ? "#FFFFFF" : theme.colors.textSecondary,
                        }}
                      >
                        {p.id} ({p.fastingHours}h)
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </SectionCard>



        <SectionCard title="🧠 Metabolismo Adaptativo">
          <View style={styles.metabolismRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.metabolismDesc}>
                O app cruza suas pesagens com as calorias registradas para
                aprender seu TDEE real e sugerir ajustes de meta quando
                detectar platô de peso.
              </Text>
              <Text style={[styles.metabolismDesc, { marginTop: 6, color: theme.colors.textMuted }]}>
                Requer 7 pesagens nos últimos 30 dias. Registre na aba
                Estatísticas.
              </Text>
            </View>
            <Switch
              value={metabolismEnabled}
              onValueChange={setMetabolismEnabled}
              trackColor={{
                false: theme.colors.surfaceElevated,
                true: theme.colors.primary + '88',
              }}
              thumbColor={metabolismEnabled ? theme.colors.primary : theme.colors.textMuted}
            />
          </View>
        </SectionCard>

        <SectionCard title="💾 Segurança & Backup">
          <Text style={styles.macroHint}>
            Exporte todos os seus dados (perfil, histórico e biblioteca) em um
            código de texto seguro.
          </Text>
          <View style={styles.backupActions}>
            <TouchableOpacity style={styles.backupBtn} onPress={handleExport}>
              <Download size={16} color={theme.colors.primary} />
              <Text style={styles.backupBtnText}>Exportar JSON</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.backupBtn,
                { borderColor: theme.colors.textSecondary + "33" },
              ]}
              onPress={() => {
                setImportMode(true);
                setBackupString("");
                setBackupModalVisible(true);
              }}
            >
              <Upload size={16} color={theme.colors.textSecondary} />
              <Text
                style={[
                  styles.backupBtnText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Importar JSON
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.backupBtn,
              { marginTop: 12, borderColor: theme.colors.primary + "66" },
            ]}
            onPress={handleExportDatabase}
          >
            <Database size={16} color={theme.colors.primary} />
            <Text style={styles.backupBtnText}>Exportar SQLite (.db)</Text>
          </TouchableOpacity>
        </SectionCard>

        <SectionCard title="🎨 Aparência">
          <Text style={styles.macroHint}>
            Escolha o tema que melhor combina com seu estilo.
          </Text>
          <View style={styles.themeRow}>
            <TouchableOpacity
              style={[
                styles.themeChip,
                themeName === "blackBlue" && styles.themeChipActive,
              ]}
              onPress={() => setTheme("blackBlue")}
            >
              <View
                style={[styles.themePreview, { backgroundColor: "#000000" }]}
              >
                <View
                  style={[
                    styles.themePreviewInner,
                    { backgroundColor: "#3B82F6" },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.themeChipText,
                  themeName === "blackBlue" && styles.themeChipTextActive,
                ]}
              >
                Black Blue
              </Text>
              {themeName === "blackBlue" && <Check size={14} color="#fff" />}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.themeChip,
                themeName === "darkLavender" && styles.themeChipActive,
              ]}
              onPress={() => setTheme("darkLavender")}
            >
              <View
                style={[styles.themePreview, { backgroundColor: "#1A1625" }]}
              >
                <View
                  style={[
                    styles.themePreviewInner,
                    { backgroundColor: "#A78BFA" },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.themeChipText,
                  themeName === "darkLavender" && styles.themeChipTextActive,
                ]}
              >
                Lavender
              </Text>
              {themeName === "darkLavender" && <Check size={14} color="#fff" />}
            </TouchableOpacity>
          </View>
        </SectionCard>

        <SectionCard title="Privacidade">
          <Text style={styles.macroHint}>
            Apague permanentemente todos os seus dados armazenados no dispositivo,
            incluindo perfil, histórico, refeições e configurações.
          </Text>
          <TouchableOpacity
            style={styles.deleteDataBtn}
            onPress={() =>
              showAlert(
                "Apagar todos os dados",
                "Isso irá apagar permanentemente todo o seu histórico, refeições, alimentos personalizados e configurações. Esta ação não pode ser desfeita.",
                "confirm",
                [
                  { text: "Cancelar", style: "cancel" },
                  {
                    text: "Apagar tudo",
                    style: "destructive",
                    onPress: async () => {
                      try {
                        await SettingsService.resetDatabase();
                        showAlert(
                          "Dados apagados",
                          "Todos os seus dados foram removidos permanentemente.",
                          "success",
                        );
                      } catch (e) {
                        showAlert("Erro", "Não foi possível apagar os dados. Tente novamente.", "error");
                      }
                    },
                  },
                ],
              )
            }
          >
            <Trash2 size={16} color="#E57373" />
            <Text style={styles.deleteDataBtnText}>Apagar todos os meus dados</Text>
          </TouchableOpacity>
        </SectionCard>

        <View style={styles.inlineAction}>
          <TouchableOpacity
            style={[styles.saveBtn, saved && styles.saveBtnSaved]}
            onPress={handleSave}
          >
            <Text style={styles.saveBtnText}>
              {saved ? "✅ Salvo!" : "Salvar Perfil & Metas"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={backupModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalSheet, { maxHeight: "80%" }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>
                {importMode ? "Importar Dados" : "Exportar Dados"}
              </Text>
              <Text style={styles.modalSubtitle}>
                {importMode
                  ? "Cole abaixo o código de backup."
                  : "Copie o código abaixo e guarde em local seguro."}
              </Text>

              <TextInput
                style={styles.backupInput}
                multiline
                numberOfLines={6}
                value={backupString}
                onChangeText={setBackupString}
                placeholder="Cole o código aqui..."
                placeholderTextColor={theme.colors.textMuted}
                selectTextOnFocus={!importMode}
                editable={importMode}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setBackupModalVisible(false)}
                >
                  <Text style={styles.cancelTxt}>Fechar</Text>
                </TouchableOpacity>

                {!importMode && (
                  <TouchableOpacity
                    style={[
                      styles.confirmBtn,
                      {
                        flex: 1.5,
                        backgroundColor: copied
                          ? theme.colors.success
                          : theme.colors.primary,
                      },
                    ]}
                    onPress={handleCopy}
                  >
                    {copied ? (
                      <CheckCircle2 size={16} color="#fff" />
                    ) : (
                      <Copy size={16} color="#fff" />
                    )}
                    <Text style={styles.confirmTxt}>
                      {copied ? "Copiado!" : "Copiar Código"}
                    </Text>
                  </TouchableOpacity>
                )}

                {importMode && (
                  <TouchableOpacity
                    style={[styles.confirmBtn, { flex: 1.5 }]}
                    onPress={handleImportConfirm}
                  >
                    <RefreshCw size={16} color="#fff" />
                    <Text style={styles.confirmTxt}>Restaurar</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  const { sectionStyles } = getStyles(theme);
  return (
    <View style={sectionStyles.card}>
      <Text style={sectionStyles.title}>{title}</Text>
      {children}
    </View>
  );
}

interface InputFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  numeric?: boolean;
  unit?: string;
}

function InputField({
  label,
  placeholder,
  value,
  onChangeText,
  numeric,
  unit,
}: InputFieldProps) {
  const { theme } = useTheme();
  const { inputStyles } = getStyles(theme);
  const [focused, setFocused] = useState(false);
  return (
    <View style={inputStyles.container}>
      <Text style={inputStyles.label}>{label.toUpperCase()}</Text>
      <View style={[inputStyles.wrapper, focused && inputStyles.focused]}>
        <TextInput
          style={inputStyles.input}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.textMuted}
          value={value}
          onChangeText={onChangeText}
          keyboardType={numeric ? "numeric" : "default"}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {unit && <Text style={inputStyles.unit}>{unit}</Text>}
      </View>
    </View>
  );
}

interface MacroRatioInputProps {
  label: string;
  color: string;
  value: string;
  onChangeText: (v: string) => void;
}

function MacroRatioInput({
  label,
  color,
  value,
  onChangeText,
}: MacroRatioInputProps) {
  const { theme } = useTheme();
  const { macroInputStyles } = getStyles(theme);
  return (
    <View style={macroInputStyles.container}>
      <Text style={[macroInputStyles.label, { color }]}>
        {label.toUpperCase()}
      </Text>
      <View style={macroInputStyles.wrapper}>
        <TextInput
          style={[macroInputStyles.input, { color }]}
          value={value}
          onChangeText={onChangeText}
          keyboardType="numeric"
          maxLength={3}
        />
        <Text style={macroInputStyles.percent}>%</Text>
      </View>
    </View>
  );
}
function getStyles(theme: any) {
  const styles = StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: theme.spacing.m,
    },
    pageHeader: {
      marginBottom: theme.spacing.xl,
    },
    pageTitle: {
      fontSize: theme.fontSize.xxl,
      fontWeight: "800",
      color: theme.colors.text,
      letterSpacing: -0.5,
    },
    pageSubtitle: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textSecondary,
      marginTop: 4,
    },
    fieldLabel: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.textMuted,
      letterSpacing: 1,
      marginBottom: 10,
    },
    sexRow: { flexDirection: "row", gap: 12, marginBottom: theme.spacing.l },
    sexBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 14,
      borderRadius: theme.borderRadius.l,
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      gap: 8,
    },
    sexBtnActive: {
      backgroundColor: theme.colors.primary + "15",
      borderColor: theme.colors.primary,
    },
    sexBtnIcon: { fontSize: 18, color: theme.colors.textMuted },
    sexBtnLabel: {
      fontSize: theme.fontSize.s,
      fontWeight: "700",
      color: theme.colors.textSecondary,
    },
    sexBtnLabelActive: { color: theme.colors.primary },
    threeCol: { flexDirection: "row", marginBottom: theme.spacing.m },
    activityRow: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderRadius: theme.borderRadius.l,
      backgroundColor: theme.colors.surfaceSelected,
      marginBottom: 8,
      borderWidth: 1.5,
      borderColor: "transparent",
    },
    activityRowActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + "10",
    },
    radioCircle: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: theme.colors.borderLight,
      marginRight: 12,
    },
    radioFilled: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary,
    },
    activityLabel: {
      flex: 1,
      fontSize: theme.fontSize.s,
      fontWeight: "600",
      color: theme.colors.textSecondary,
    },
    activityLabelActive: { color: theme.colors.text },
    activityFactor: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.textMuted,
    },
    goalRow: { flexDirection: "row", gap: 12 },
    goalBtn: {
      flex: 1,
      alignItems: "center",
      padding: 16,
      borderRadius: theme.borderRadius.l,
      backgroundColor: theme.colors.surface,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
    },
    goalBtnActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + "15",
    },
    goalEmoji: { fontSize: 24, marginBottom: 8 },
    goalLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: theme.colors.textSecondary,
    },
    goalLabelActive: { color: theme.colors.primary },
    intensityContainer: { gap: 10 },
    intensityBtn: {
      padding: 14,
      borderRadius: theme.borderRadius.l,
      backgroundColor: theme.colors.surfaceSelected,
      borderWidth: 1.5,
      borderColor: "transparent",
    },
    intensityBtnActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + "10",
    },
    intensityLabel: {
      fontSize: theme.fontSize.s,
      fontWeight: "700",
      color: theme.colors.textSecondary,
    },
    intensityLabelActive: { color: theme.colors.text },
    intensityDesc: {
      fontSize: 11,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    resultCard: {
      backgroundColor: theme.colors.primary,
      borderRadius: 24,
      padding: 24,
      marginBottom: theme.spacing.xl,
      alignItems: "center",
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.4,
      shadowRadius: 15,
      elevation: 8,
    },
    resultTitle: {
      fontSize: 12,
      fontWeight: "800",
      color: "rgba(255,255,255,0.8)",
      letterSpacing: 1,
      marginBottom: 8,
    },
    resultCalories: {
      fontSize: 48,
      fontWeight: "900",
      color: "#fff",
      letterSpacing: -1,
    },
    resultUnit: {
      fontSize: theme.fontSize.s,
      color: "rgba(255,255,255,0.8)",
      marginTop: 2,
      marginBottom: 12,
    },
    resultDetails: { flexDirection: "row", gap: 20 },
    resultDetailText: { fontSize: theme.fontSize.xs, color: "#fff" },
    macroHint: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginBottom: theme.spacing.m,
      textAlign: "center",
    },
    macroRatioRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: theme.spacing.m,
    },
    inlineAction: {
      paddingHorizontal: theme.spacing.m,
      marginBottom: theme.spacing.m,
    },
    saveBtn: {
      backgroundColor: theme.colors.primary,
      padding: theme.spacing.m,
      borderRadius: theme.borderRadius.l,
      alignItems: "center",
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.5,
      shadowRadius: 12,
      elevation: 8,
    },
    saveBtnSaved: { backgroundColor: theme.colors.success },
    saveBtnText: {
      color: "#fff",
      fontSize: theme.fontSize.l,
      fontWeight: "800",
    },
    backupActions: { flexDirection: "row", gap: 12 },
    backupBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: theme.colors.primary + "44",
      backgroundColor: theme.colors.surfaceSelected,
    },
    backupBtnText: {
      fontSize: theme.fontSize.s,
      fontWeight: "700",
      color: theme.colors.primary,
    },
    deleteDataBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      paddingVertical: 13,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1,
      borderColor: "#5C1F1F",
      backgroundColor: "#1E0E0E",
    },
    deleteDataBtnText: {
      color: "#E57373",
      fontSize: theme.fontSize.s,
      fontWeight: "700",
    },

    // ── Adaptive Metabolism ──
    metabolismRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    metabolismDesc: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textSecondary,
      lineHeight: 20,
    },

    // ── Theme Selector ──
    themeRow: {
      flexDirection: "row",
      gap: 12,
    },
    themeChip: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceSelected,
      padding: 10,
      borderRadius: 14,
      gap: 10,
      borderWidth: 2,
      borderColor: "transparent",
    },
    themeChipActive: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary + "10",
    },
    themePreview: {
      width: 24,
      height: 24,
      borderRadius: 6,
      padding: 3,
    },
    themePreviewInner: {
      flex: 1,
      borderRadius: 3,
    },
    themeChipText: {
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
      color: theme.colors.textSecondary,
    },
    themeChipTextActive: {
      color: theme.colors.text,
    },

    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.7)",
      justifyContent: "center",
      padding: theme.spacing.m,
    },
    modalSheet: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.l,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    modalTitle: {
      fontSize: theme.fontSize.xl,
      fontWeight: "800",
      color: theme.colors.text,
      marginBottom: 8,
    },
    modalSubtitle: {
      fontSize: theme.fontSize.s,
      color: theme.colors.textMuted,
      marginBottom: 20,
      lineHeight: 18,
    },
    backupInput: {
      backgroundColor: theme.colors.background,
      borderRadius: theme.borderRadius.m,
      padding: theme.spacing.m,
      color: theme.colors.textSecondary,
      fontSize: 12,
      fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
      textAlignVertical: "top",
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    modalActions: { flexDirection: "row", gap: 12 },
    cancelBtn: {
      flex: 1,
      paddingVertical: 14,
      alignItems: "center",
      borderRadius: theme.borderRadius.l,
      backgroundColor: theme.colors.surfaceSelected,
    },
    cancelTxt: { color: theme.colors.textSecondary, fontWeight: "700" },
    confirmBtn: {
      flex: 1,
      backgroundColor: theme.colors.primary,
      paddingVertical: 14,
      borderRadius: theme.borderRadius.l,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    confirmTxt: { color: "#fff", fontWeight: "800" },
  });

  const sectionStyles = StyleSheet.create({
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.xl,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    title: {
      fontSize: theme.fontSize.m,
      fontWeight: "700",
      color: theme.colors.text,
      marginBottom: theme.spacing.m,
    },
  });

  const inputStyles = StyleSheet.create({
    container: { marginBottom: theme.spacing.m },
    label: {
      fontSize: 10,
      fontWeight: "700",
      color: theme.colors.textMuted,
      letterSpacing: 1,
      marginBottom: 5,
    },
    wrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      paddingHorizontal: theme.spacing.m,
    },
    focused: { borderColor: theme.colors.primary },
    input: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.fontSize.m,
      paddingVertical: 12,
    },
    unit: {
      color: theme.colors.textMuted,
      fontSize: theme.fontSize.s,
      fontWeight: "600",
    },
  });

  const macroInputStyles = StyleSheet.create({
    container: { flex: 1, alignItems: "center" },
    label: { fontSize: 10, fontWeight: "700", marginBottom: 6 },
    wrapper: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surfaceSelected,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      paddingVertical: 10,
      paddingHorizontal: 8,
      width: "100%",
    },
    input: {
      fontSize: 22,
      fontWeight: "800",
      textAlign: "center",
      minWidth: 40,
    },
    percent: {
      fontSize: 14,
      color: theme.colors.textMuted,
      fontWeight: "600",
      marginLeft: 2,
      alignSelf: "flex-end",
    },
  });

  return { styles, sectionStyles, inputStyles, macroInputStyles };
}
