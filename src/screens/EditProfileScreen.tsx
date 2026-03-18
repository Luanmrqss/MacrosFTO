import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMacros } from '../context/MacrosContext';
import { theme } from '../styles/theme';

type Sex = 'male' | 'female';
type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'veryActive';
type Goal = 'lose' | 'maintain' | 'gain';

const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; factor: number }> = {
  sedentary:  { label: 'Sedentário (sem exercícios)',       factor: 1.2 },
  light:      { label: 'Leve (1-3x por semana)',            factor: 1.375 },
  moderate:   { label: 'Moderado (3-5x por semana)',        factor: 1.55 },
  active:     { label: 'Ativo (6-7x por semana)',           factor: 1.725 },
  veryActive: { label: 'Muito Ativo (2x/dia ou trabalho físico)', factor: 1.9 },
};

const GOAL_LABELS: Record<Goal, { label: string; emoji: string; adjustment: number }> = {
  lose:     { label: 'Perder Peso',   emoji: '📉', adjustment: -500 },
  maintain: { label: 'Manter',        emoji: '⚖️',  adjustment: 0 },
  gain:     { label: 'Ganhar Massa',  emoji: '📈', adjustment: +300 },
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
  bodyFat: string;
}

const DEFAULT_PROFILE: ProfileData = {
  name: '',
  sex: 'male',
  age: '',
  weightKg: '',
  heightCm: '',
  targetWeightKg: '',
  activityLevel: 'moderate',
  goal: 'maintain',
  bodyFat: '',
};

function calculateMifflinStJeor(profile: ProfileData): number | null {
  const weight = parseFloat(profile.weightKg);
  const height = parseFloat(profile.heightCm);
  const age    = parseInt(profile.age);
  if (!weight || !height || !age) return null;

  // Mifflin-St Jeor Equation
  const bmr =
    profile.sex === 'male'
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * ACTIVITY_LABELS[profile.activityLevel].factor;
  const goalAdjustment = GOAL_LABELS[profile.goal].adjustment;
  return Math.round(tdee + goalAdjustment);
}

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const { setTargets } = useMacros();
  const [profile, setProfile] = useState<ProfileData>(DEFAULT_PROFILE);
  const [proteinRatio, setProteinRatio] = useState('30');
  const [carbsRatio, setCarbsRatio]     = useState('45');
  const [fatRatio, setFatRatio]         = useState('25');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const stored = await AsyncStorage.getItem('user_profile');
      if (stored) setProfile(JSON.parse(stored));

      const ratios = await AsyncStorage.getItem('macro_ratios');
      if (ratios) {
        const { p, c, f } = JSON.parse(ratios);
        setProteinRatio(String(p));
        setCarbsRatio(String(c));
        setFatRatio(String(f));
      }
    } catch (e) {
      console.error('ProfileScreen: failed to load', e);
    }
  };

  const estimatedCalories = calculateMifflinStJeor(profile);

  const handleSave = async () => {
    const p = parseInt(proteinRatio) || 0;
    const c = parseInt(carbsRatio)   || 0;
    const f = parseInt(fatRatio)     || 0;

    if (p + c + f !== 100) {
      Alert.alert(
        'Proporção inválida',
        `A soma dos macros deve ser 100%. Atual: ${p + c + f}%`,
      );
      return;
    }

    try {
      await AsyncStorage.setItem('user_profile', JSON.stringify(profile));
      await AsyncStorage.setItem('macro_ratios', JSON.stringify({ p, c, f }));

      const calories = estimatedCalories ?? 2000;
      setTargets({
        calories,
        protein: Math.round((calories * p / 100) / 4),
        carbs:   Math.round((calories * c / 100) / 4),
        fat:     Math.round((calories * f / 100) / 9),
      });
      // --- Save Weight History ---
      const today = new Date().toISOString().split('T')[0];
      const weight = parseFloat(profile.weightKg);
      if (!isNaN(weight)) {
        const historyStr = await AsyncStorage.getItem('weight_history');
        let history: { date: string; weight: number }[] = historyStr ? JSON.parse(historyStr) : [];
        
        // Remove existing entry for today if it exists, then add new one
        history = history.filter(h => h.date !== today);
        history.push({ date: today, weight });
        
        // Keep only last 30 entries to avoid bloat
        if (history.length > 30) history = history.slice(-30);
        
        await AsyncStorage.setItem('weight_history', JSON.stringify(history));
      }
      // ---------------------------

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      Alert.alert('✅ Perfil salvo!', 'Suas metas foram atualizadas com sucesso.');
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível salvar suas informações.');
    }
  };

  const update = <K extends keyof ProfileData>(key: K, value: ProfileData[K]) =>
    setProfile(prev => ({ ...prev, [key]: value }));

  const totalRatio = (parseInt(proteinRatio)||0) + (parseInt(carbsRatio)||0) + (parseInt(fatRatio)||0);
  const ratioOk = totalRatio === 100;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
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
        {/* Page Title */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Meu Perfil</Text>
          <Text style={styles.pageSubtitle}>Configure suas metas e dados pessoais</Text>
        </View>

        {/* Name */}
        <SectionCard title="👤 Identificação">
          <InputField
            label="Nome"
            placeholder="Seu nome"
            value={profile.name}
            onChangeText={v => update('name', v)}
          />
        </SectionCard>

        {/* Body Data */}
        <SectionCard title="📏 Dados Corporais">
          {/* Sex selector */}
          <Text style={styles.fieldLabel}>SEXO</Text>
          <View style={styles.sexRow}>
            {(['male', 'female'] as Sex[]).map(s => (
              <TouchableOpacity
                key={s}
                style={[styles.sexBtn, profile.sex === s && styles.sexBtnActive]}
                onPress={() => update('sex', s)}
              >
                <Text style={styles.sexBtnIcon}>{s === 'male' ? '♂' : '♀'}</Text>
                <Text style={[styles.sexBtnLabel, profile.sex === s && styles.sexBtnLabelActive]}>
                  {s === 'male' ? 'Masculino' : 'Feminino'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.threeCol}>
            <View style={{ flex: 1 }}>
              <InputField label="Idade" placeholder="25" value={profile.age} onChangeText={v => update('age', v)} numeric unit="anos" />
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1 }}>
              <InputField label="Peso Atual" placeholder="70" value={profile.weightKg} onChangeText={v => update('weightKg', v)} numeric unit="kg" />
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1 }}>
              <InputField label="Altura" placeholder="175" value={profile.heightCm} onChangeText={v => update('heightCm', v)} numeric unit="cm" />
            </View>
          </View>

          <View style={styles.threeCol}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Peso Alvo"
                placeholder="65"
                value={profile.targetWeightKg}
                onChangeText={v => update('targetWeightKg', v)}
                numeric
                unit="kg"
              />
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1 }}>
              <InputField
                label="Body Fat"
                placeholder="15"
                value={profile.bodyFat || ''}
                onChangeText={v => update('bodyFat', v)}
                numeric
                unit="%"
              />
            </View>
          </View>
        </SectionCard>

        {/* Activity Level */}
        <SectionCard title="🏃 Nível de Atividade">
          {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map(level => (
            <TouchableOpacity
              key={level}
              style={[
                styles.activityRow,
                profile.activityLevel === level && styles.activityRowActive,
              ]}
              onPress={() => update('activityLevel', level)}
            >
              <View style={[styles.radioCircle, profile.activityLevel === level && styles.radioFilled]} />
              <Text style={[styles.activityLabel, profile.activityLevel === level && styles.activityLabelActive]}>
                {ACTIVITY_LABELS[level].label}
              </Text>
              <Text style={styles.activityFactor}>×{ACTIVITY_LABELS[level].factor}</Text>
            </TouchableOpacity>
          ))}
        </SectionCard>

        {/* Goal */}
        <SectionCard title="🎯 Objetivo">
          <View style={styles.goalRow}>
            {(Object.keys(GOAL_LABELS) as Goal[]).map(g => (
              <TouchableOpacity
                key={g}
                style={[styles.goalBtn, profile.goal === g && styles.goalBtnActive]}
                onPress={() => update('goal', g)}
              >
                <Text style={styles.goalEmoji}>{GOAL_LABELS[g].emoji}</Text>
                <Text style={[styles.goalLabel, profile.goal === g && styles.goalLabelActive]}>
                  {GOAL_LABELS[g].label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </SectionCard>

        {/* Estimated Calories (Mifflin-St Jeor Result) */}
        {estimatedCalories !== null && (
          <View style={styles.resultCard}>
            <Text style={styles.resultTitle}>⚡ Estimativa Mifflin-St Jeor</Text>
            <Text style={styles.resultCalories}>{estimatedCalories.toLocaleString('pt-BR')}</Text>
            <Text style={styles.resultUnit}>kcal / dia recomendadas</Text>
            <View style={styles.resultDetails}>
              <Text style={styles.resultDetailText}>
                Objetivo: <Text style={{ color: theme.colors.primary }}>{GOAL_LABELS[profile.goal].label}</Text>
              </Text>
              {parseFloat(profile.targetWeightKg) > 0 && parseFloat(profile.weightKg) > 0 && (
                <Text style={styles.resultDetailText}>
                  Diferença: <Text style={{ color: theme.colors.calories }}>
                    {(parseFloat(profile.targetWeightKg) - parseFloat(profile.weightKg)).toFixed(1)} kg
                  </Text>
                </Text>
              )}
            </View>
          </View>
        )}

        {/* Macro Distribution */}
        <SectionCard title="🥗 Distribuição de Macros">
          <Text style={styles.macroHint}>A soma deve ser 100%. Atual: <Text style={{ color: ratioOk ? theme.colors.success : theme.colors.error }}>{totalRatio}%</Text></Text>
          <View style={styles.macroRatioRow}>
            <MacroRatioInput label="Proteína" color={theme.colors.protein} value={proteinRatio} onChangeText={setProteinRatio} />
            <MacroRatioInput label="Carboidrato" color={theme.colors.carbs} value={carbsRatio} onChangeText={setCarbsRatio} />
            <MacroRatioInput label="Gordura" color={theme.colors.fat} value={fatRatio} onChangeText={setFatRatio} />
          </View>

          {estimatedCalories !== null && ratioOk && (
            <View style={styles.macroPreviewRow}>
              {[
                { label: 'Proteína', cal: estimatedCalories, ratio: parseInt(proteinRatio)||0, perG: 4, color: theme.colors.protein },
                { label: 'Carbs',    cal: estimatedCalories, ratio: parseInt(carbsRatio)||0,   perG: 4, color: theme.colors.carbs },
                { label: 'Gordura',  cal: estimatedCalories, ratio: parseInt(fatRatio)||0,     perG: 9, color: theme.colors.fat },
              ].map(m => (
                <View key={m.label} style={styles.macroPreviewItem}>
                  <Text style={[styles.macroPreviewValue, { color: m.color }]}>
                    {Math.round((m.cal * m.ratio / 100) / m.perG)}g
                  </Text>
                  <Text style={styles.macroPreviewLabel}>{m.label}</Text>
                </View>
              ))}
            </View>
          )}
        </SectionCard>

        <View style={{ height: 20 }} />

        {/* Save Button moved inside ScrollView */}
        <View style={styles.inlineAction}>
          <TouchableOpacity
            style={[styles.saveBtn, saved && styles.saveBtnSaved]}
            onPress={handleSave}
          >
            <Text style={styles.saveBtnText}>{saved ? '✅ Salvo!' : 'Salvar Perfil & Metas'}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={sectionStyles.card}>
      <Text style={sectionStyles.title}>{title}</Text>
      {children}
    </View>
  );
}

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
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: theme.spacing.m,
  },
});

interface InputFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  numeric?: boolean;
  unit?: string;
}

function InputField({ label, placeholder, value, onChangeText, numeric, unit }: InputFieldProps) {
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
          keyboardType={numeric ? 'numeric' : 'default'}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        {unit && <Text style={inputStyles.unit}>{unit}</Text>}
      </View>
    </View>
  );
}

const inputStyles = StyleSheet.create({
  container: { marginBottom: theme.spacing.m },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 1,
    marginBottom: 5,
  },
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontWeight: '600',
  },
});

function MacroRatioInput({ label, color, value, onChangeText }: { label: string; color: string; value: string; onChangeText: (v: string) => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={macroInputStyles.container}>
      <Text style={[macroInputStyles.label, { color }]}>{label}</Text>
      <View style={[macroInputStyles.wrapper, focused && { borderColor: color }]}>
        <TextInput
          style={[macroInputStyles.input, { color }]}
          keyboardType="numeric"
          value={value}
          onChangeText={onChangeText}
          maxLength={3}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        <Text style={macroInputStyles.percent}>%</Text>
      </View>
    </View>
  );
}

const macroInputStyles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  label: { fontSize: 10, fontWeight: '700', marginBottom: 6, letterSpacing: 0.5 },
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: theme.borderRadius.m,
    borderWidth: 1.5,
    borderColor: theme.colors.borderLight,
    paddingVertical: 10,
    paddingHorizontal: 8,
    width: '100%',
  },
  input: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    minWidth: 40,
  },
  percent: {
    fontSize: 14,
    color: theme.colors.textMuted,
    fontWeight: '600',
    marginLeft: 2,
    alignSelf: 'flex-end',
    marginBottom: 2,
  },
});

// ── Main Styles ────────────────────────────────────────────────────────────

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
    marginBottom: theme.spacing.l,
  },
  pageTitle: {
    fontSize: theme.fontSize.xxl,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textMuted,
    marginTop: 4,
  },

  fieldLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 1,
    marginBottom: 8,
  },

  // Sex
  sexRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: theme.spacing.m,
  },
  sexBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: theme.borderRadius.m,
    backgroundColor: theme.colors.surfaceSelected,
    borderWidth: 1.5,
    borderColor: theme.colors.borderLight,
  },
  sexBtnActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryGlow,
  },
  sexBtnIcon: {
    fontSize: 18,
    color: theme.colors.textSecondary,
  },
  sexBtnLabel: {
    fontSize: theme.fontSize.s,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  sexBtnLabelActive: {
    color: theme.colors.primary,
  },

  threeCol: {
    flexDirection: 'row',
  },

  // Activity
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: theme.borderRadius.m,
    marginBottom: 6,
    backgroundColor: theme.colors.surfaceSelected,
    gap: 10,
  },
  activityRowActive: {
    backgroundColor: theme.colors.primaryGlow,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
  },
  radioFilled: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primary,
  },
  activityLabel: {
    flex: 1,
    fontSize: theme.fontSize.s,
    color: theme.colors.textMuted,
  },
  activityLabelActive: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
  activityFactor: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: '700',
  },

  // Goal
  goalRow: {
    flexDirection: 'row',
    gap: 8,
  },
  goalBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: theme.borderRadius.m,
    backgroundColor: theme.colors.surfaceSelected,
    borderWidth: 1.5,
    borderColor: theme.colors.borderLight,
    gap: 4,
  },
  goalBtnActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryGlow,
  },
  goalEmoji: { fontSize: 22 },
  goalLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  goalLabelActive: {
    color: theme.colors.primary,
  },

  // Result Card
  resultCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.l,
    marginBottom: theme.spacing.m,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.primary + '44',
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
  resultTitle: {
    fontSize: theme.fontSize.s,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  resultCalories: {
    fontSize: 54,
    fontWeight: '900',
    color: theme.colors.text,
    letterSpacing: -2,
  },
  resultUnit: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  resultDetails: {
    flexDirection: 'row',
    gap: 20,
  },
  resultDetailText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
  },

  // Macro ratios
  macroHint: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.m,
    textAlign: 'center',
  },
  macroRatioRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: theme.spacing.m,
  },
  macroPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: theme.borderRadius.m,
    padding: theme.spacing.m,
  },
  macroPreviewItem: { alignItems: 'center' },
  macroPreviewValue: {
    fontSize: theme.fontSize.xl,
    fontWeight: '800',
  },
  macroPreviewLabel: {
    fontSize: 10,
    color: theme.colors.textMuted,
    marginTop: 2,
  },

  // Bottom
  inlineAction: {
    paddingHorizontal: theme.spacing.m,
    marginBottom: theme.spacing.m,
  },
  saveBtn: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.l,
    alignItems: 'center',
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  saveBtnSaved: {
    backgroundColor: theme.colors.success,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: theme.fontSize.l,
    fontWeight: '800',
  },
});
