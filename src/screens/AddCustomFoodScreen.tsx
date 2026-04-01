import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  FlameKindling,
  Beef,
  Wheat,
  Droplets,
  Tag,
  Save,
  Info,
} from 'lucide-react-native';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMacros } from '../context/MacrosContext';
import { useTheme } from "../context/ThemeContext";
import { theme as legacyTheme } from "../styles/theme";
import { RootStackParamList } from '../../App';

interface MacroFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  accent: string;
  Icon: React.ComponentType<any>;
  unit: string;
}

function MacroField({ label, placeholder, value, onChangeText, accent, Icon, unit }: MacroFieldProps) {
  const { theme } = useTheme();
  const { fieldStyles } = getStyles(theme);
  const [focused, setFocused] = useState(false);
  return (
    <View style={fieldStyles.wrapper}>
      <View style={[fieldStyles.iconBox, { backgroundColor: accent + '22' }]}>
        <Icon size={16} color={accent} strokeWidth={2.5} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[fieldStyles.label, { color: accent }]}>{label}</Text>
        <View style={[fieldStyles.inputRow, focused && { borderColor: accent }]}>
          <TextInput
            style={fieldStyles.input}
            placeholder={placeholder}
            placeholderTextColor={theme.colors.textMuted}
            value={value}
            onChangeText={onChangeText}
            keyboardType="numeric"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
          <Text style={fieldStyles.unit}>{unit || 'g'}</Text>
        </View>
      </View>
    </View>
  );
}


export default function AddCustomFoodScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { addCustomFood, showAlert } = useMacros();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { styles } = getStyles(theme);

  const [name, setName]       = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs]     = useState('');
  const [fat, setFat]         = useState('');
  const [baseAmount, setBaseAmount] = useState('100');
  const [baseUnit, setBaseUnit]     = useState('g');
  const [nameFocused, setNameFocused] = useState(false);
  const [baseFocused, setBaseFocused] = useState(false);

  // Auto-calculate calories from macros
  const autoCalories =
    (parseFloat(protein) || 0) * 4 +
    (parseFloat(carbs)   || 0) * 4 +
    (parseFloat(fat)     || 0) * 9;

  const handleSave = () => {
    if (!name.trim()) {
      showAlert('Campo obrigatório', 'Por favor, insira o nome do alimento.', 'warning');
      return;
    }

    const amount = parseFloat(baseAmount) || 100;
    const ratio = 100 / amount;

    const normalizedProtein = (parseFloat(protein) || 0) * ratio;
    const normalizedCarbs   = (parseFloat(carbs)   || 0) * ratio;
    const normalizedFat     = (parseFloat(fat)     || 0) * ratio;
    const normalizedCals    = autoCalories * ratio;

    addCustomFood({
      name:     name.trim(),
      calories: Math.round(normalizedCals),
      protein:  Number(normalizedProtein.toFixed(1)),
      carbs:    Number(normalizedCarbs.toFixed(1)),
      fat:      Number(normalizedFat.toFixed(1)),
      servingSize: amount,
      servingUnit: baseUnit,
    });
    showAlert('✅ Salvo!', `${name.trim()} foi adicionado à sua biblioteca.`, 'success');
    navigation.goBack();
  };

  const hasAnyMacro = !!(protein || carbs || fat);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Info Banner */}
        <View style={styles.infoBanner}>
          <Info size={14} color={theme.colors.secondary} strokeWidth={2} />
          <Text style={styles.infoBannerText}>
            Insira os valores para a porção do seu alimento.
          </Text>
        </View>

        {/* Name Field */}
        <Text style={styles.sectionLabel}>NOME DO ALIMENTO</Text>
        <View style={[
          styles.nameInputRow,
          nameFocused && { borderColor: theme.colors.primary }
        ]}>
          <Tag size={16} color={theme.colors.textMuted} strokeWidth={2} />
          <TextInput
            style={styles.nameInput}
            placeholder="Ex: Frango Grelhado"
            placeholderTextColor={theme.colors.textMuted}
            value={name}
            onChangeText={setName}
            onFocus={() => setNameFocused(true)}
            onBlur={() => setNameFocused(false)}
          />
        </View>

        {/* Portion Definition */}
        <Text style={styles.sectionLabel}>PORÇÃO REFERENTE</Text>
        <View style={styles.portionRow}>
          <View style={[
            styles.portionInputBox,
            baseFocused && { borderColor: theme.colors.primary }
          ]}>
            <TextInput
              style={styles.portionInput}
              keyboardType="numeric"
              value={baseAmount}
              onChangeText={setBaseAmount}
              onFocus={() => setBaseFocused(true)}
              onBlur={() => setBaseFocused(false)}
            />
          </View>
          <View style={styles.unitSelector}>
            {['g', 'ml', 'un'].map(u => (
              <TouchableOpacity
                key={u}
                onPress={() => setBaseUnit(u)}
                style={[
                  styles.unitBtn,
                  baseUnit === u && { backgroundColor: theme.colors.primary }
                ]}
              >
                <Text style={[
                  styles.unitBtnText,
                  baseUnit === u && { color: '#fff' }
                ]}>{u}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Macros */}
        <Text style={styles.sectionLabel}>MACRONUTRIENTES</Text>
        <View style={styles.macroGrid}>
          <MacroField
            label="Proteína"
            placeholder="0"
            value={protein}
            onChangeText={setProtein}
            accent={theme.colors.protein}
            Icon={Beef}
            unit={baseUnit}
          />
          <View style={{ width: 10 }} />
          <MacroField
            label="Carbs"
            placeholder="0"
            value={carbs}
            onChangeText={setCarbs}
            accent={theme.colors.carbs}
            Icon={Wheat}
            unit={baseUnit}
          />
          <View style={{ width: 10 }} />
          <MacroField
            label="Gordura"
            placeholder="0"
            value={fat}
            onChangeText={setFat}
            accent={theme.colors.fat}
            Icon={Droplets}
            unit={baseUnit}
          />
        </View>

        {/* Auto Calorie Card */}
        <View style={styles.calorieCard}>
          <View style={styles.calorieCardLeft}>
            <View style={styles.calorieIconBg}>
              <FlameKindling size={20} color={theme.colors.calories} strokeWidth={2} />
            </View>
            <View>
              <Text style={styles.calorieLabel}>Calorias calculadas</Text>
              <Text style={styles.calorieHint}>Proteína×4 + Carbs×4 + Gordura×9</Text>
            </View>
          </View>
          <Text style={styles.calorieValue}>{Math.round(autoCalories)}</Text>
        </View>

        {/* Macro breakdown */}
        {hasAnyMacro && (
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>Distribuição de Macros</Text>
            <View style={styles.breakdownRow}>
              {[
                { l: 'Proteína', pct: autoCalories > 0 ? ((parseFloat(protein)||0)*4/autoCalories*100) : 0, c: theme.colors.protein },
                { l: 'Carbos',   pct: autoCalories > 0 ? ((parseFloat(carbs)  ||0)*4/autoCalories*100) : 0, c: theme.colors.carbs },
                { l: 'Gordura',  pct: autoCalories > 0 ? ((parseFloat(fat)    ||0)*9/autoCalories*100) : 0, c: theme.colors.fat },
              ].map(m => (
                <View key={m.l} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={[styles.breakdownPct, { color: m.c }]}>
                    {Math.round(m.pct)}%
                  </Text>
                  <Text style={styles.breakdownLabel}>{m.l}</Text>
                  <View style={styles.breakdownBarBg}>
                    <View style={[
                      styles.breakdownBar,
                      { width: `${Math.round(m.pct)}%`, backgroundColor: m.c }
                    ]} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Save Button */}
      <View style={[styles.bottomAction, { paddingBottom: insets.bottom + theme.spacing.m }]}>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Save size={18} color="#fff" strokeWidth={2.5} />
          <Text style={styles.saveBtnText}>Salvar Alimento</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function getStyles(theme: any) {
  const fieldStyles = StyleSheet.create({
    wrapper: {
      flex: 1,
      flexDirection: 'row',
      gap: 8,
      alignItems: 'flex-start',
    },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
    },
    label: {
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1,
      marginBottom: 6,
      textTransform: 'uppercase',
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      paddingHorizontal: theme.spacing.m,
    },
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

  const styles = StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scroll: { flex: 1 },
    scrollContent: {
      padding: theme.spacing.m,
      paddingTop: theme.spacing.s,
    },
    infoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.colors.secondary + '15',
      borderRadius: theme.borderRadius.m,
      padding: theme.spacing.m,
      marginBottom: theme.spacing.l,
      borderWidth: 1,
      borderColor: theme.colors.secondary + '30',
    },
    infoBannerText: {
      fontSize: theme.fontSize.s,
      color: theme.colors.secondary,
      fontWeight: '500',
    },
    sectionLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.colors.textMuted,
      letterSpacing: 1.5,
      marginBottom: theme.spacing.s,
    },
    nameInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      paddingHorizontal: theme.spacing.m,
      marginBottom: theme.spacing.l,
      height: 52,
      gap: 10,
    },
    nameInput: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.fontSize.m,
      fontWeight: '500',
    },
    macroGrid: {
      flexDirection: 'row',
      marginBottom: theme.spacing.m,
    },
    calorieCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      padding: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.calories + '44',
      marginTop: 4,
      marginBottom: theme.spacing.m,
    },
    calorieCardLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    calorieIconBg: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.colors.calories + '22',
      alignItems: 'center',
      justifyContent: 'center',
    },
    calorieLabel: {
      fontSize: theme.fontSize.m,
      fontWeight: '700',
      color: theme.colors.text,
    },
    calorieHint: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    calorieValue: {
      fontSize: 32,
      fontWeight: '900',
      color: theme.colors.calories,
      letterSpacing: -1,
    },
    breakdownCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.l,
      padding: theme.spacing.m,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    breakdownTitle: {
      fontSize: theme.fontSize.xs,
      fontWeight: '700',
      color: theme.colors.textMuted,
      letterSpacing: 1,
      marginBottom: theme.spacing.m,
      textTransform: 'uppercase',
    },
    breakdownRow: {
      flexDirection: 'row',
      gap: 8,
    },
    breakdownPct: {
      fontSize: theme.fontSize.l,
      fontWeight: '800',
    },
    breakdownLabel: {
      fontSize: theme.fontSize.xs,
      color: theme.colors.textSecondary,
      marginTop: 2,
      marginBottom: 8,
    },
    breakdownBarBg: {
      width: '100%',
      height: 4,
      backgroundColor: theme.colors.borderLight,
      borderRadius: 2,
      overflow: 'hidden',
    },
    breakdownBar: {
      height: '100%',
      borderRadius: 2,
    },
    bottomAction: {
      padding: theme.spacing.m,
      backgroundColor: theme.colors.background,
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderLight,
    },
    saveBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
      padding: theme.spacing.m,
      borderRadius: theme.borderRadius.l,
      gap: 8,
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.5,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 8,
    },
    saveBtnText: {
      color: '#fff',
      fontSize: theme.fontSize.l,
      fontWeight: '800',
    },
    portionRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: theme.spacing.l,
    },
    portionInputBox: {
      flex: 1,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      borderWidth: 1.5,
      borderColor: theme.colors.borderLight,
      height: 52,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.m,
    },
    portionInput: {
      color: theme.colors.text,
      fontSize: theme.fontSize.m,
      fontWeight: '700',
    },
    unitSelector: {
      flexDirection: 'row',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.borderRadius.m,
      padding: 4,
      borderWidth: 1,
      borderColor: theme.colors.borderLight,
    },
    unitBtn: {
      paddingHorizontal: 16,
      justifyContent: 'center',
      borderRadius: theme.borderRadius.s,
    },
    unitBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textMuted,
      textTransform: 'uppercase',
    },
  });

  return { styles, fieldStyles };
}
