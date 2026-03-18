import React, { useState, useCallback, useEffect } from 'react';
import { searchOpenFoodFacts } from '../services/openFoodFacts';
import { staticFoodDatabase } from '../services/foodDatabase';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
  Animated,
  ActivityIndicator,
} from 'react-native';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  ChevronRight,
  UtensilsCrossed,
  Apple,
  Check,
  X,
  FlameKindling,
  Minus,
  BookOpen,
  Salad,
  Globe,
} from 'lucide-react-native';
import { useNavigation, RouteProp, NavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMacros, Food, MealKey, CustomMeal, MealIngredient } from '../context/MacrosContext';
import { getDominantColor } from '../utils/foodUtils';
import { theme } from '../styles/theme';
import { RootStackParamList } from '../../App';

type SearchFoodScreenRouteProp = RouteProp<RootStackParamList, 'Search'>;

// ─────────────────────────────────────────────
// Helpers
// ────────────────────────────────────────────
function calcFromMacros(protein: number, carbs: number, fat: number) {
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

function MacroBadge({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={[badge.wrap, { backgroundColor: color + '22' }]}>
      <Text style={[badge.text, { color }]}>{label} {value}g</Text>
    </View>
  );
}

const badge = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    marginRight: 5,
  },
  text: { fontSize: 10, fontWeight: '700' },
});

// ─────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────
type MainTab = 'foods' | 'meals';

export default function SearchFoodScreen({ route }: { route: SearchFoodScreenRouteProp }) {
  const insets = useSafeAreaInsets();
  const {
    customFoods, customMeals,
    addFoodToMeal, addCustomMeal, updateCustomMeal, deleteCustomMeal,
    updateCustomFood, deleteCustomFood,
  } = useMacros();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const mealKey = (route.params?.mealKey || 'breakfast') as MealKey;

  const [mainTab, setMainTab] = useState<MainTab>('foods');

  // ── Foods tab state ──
  const [query, setQuery] = useState('');
  const [selectedFood, setSelectedFood] = useState<Food | null>(null);
  const [gramAmount, setGramAmount] = useState('100');
  const [editingFood, setEditingFood] = useState<Food | null>(null);

  // ── Meal builder state ──
  const [mealBuilderOpen, setMealBuilderOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<CustomMeal | null>(null);
  const [mealName, setMealName] = useState('');
  const [ingredients, setIngredients] = useState<MealIngredient[]>([]);
  const [ingFoodSearch, setIngFoodSearch] = useState('');
  const [addingIngredient, setAddingIngredient] = useState<Food | null>(null);
  const [ingGrams, setIngGrams] = useState('100');

  const [apiResults, setApiResults] = useState<Food[]>([]);
  const [isSearchingApi, setIsSearchingApi] = useState(false);

  useEffect(() => {
    if (route.params?.preSelectedFood) {
      setSelectedFood(route.params.preSelectedFood);
      setGramAmount('100');
    }
  }, [route.params?.preSelectedFood]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (query.trim().length >= 3) {
        setIsSearchingApi(true);
        const results = await searchOpenFoodFacts(query);
        setApiResults(results);
        setIsSearchingApi(false);
      } else {
        setApiResults([]);
      }
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const filteredFoods = [
    ...customFoods,
    ...staticFoodDatabase.filter(f => !customFoods.some(cf => cf.name === f.name))
  ].filter(f =>
    f.name.toLowerCase().includes(query.toLowerCase())
  );

  // ─────────────────── Food Tab ───────────────────
  const openAddFood = (food: Food) => {
    setSelectedFood(food);
    setGramAmount('100');
  };

  const confirmAddFood = () => {
    if (!selectedFood) return;
    const amount = parseInt(gramAmount, 10);
    if (isNaN(amount) || amount <= 0) return;
    addFoodToMeal(mealKey, selectedFood, amount);
    setSelectedFood(null);
    navigation.goBack();
  };

  const openEditFood = (food: Food) => setEditingFood(food);

  const confirmDeleteFood = (food: Food) => {
    Alert.alert(
      'Excluir Alimento',
      `Deseja excluir "${food.name}" da sua biblioteca?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => deleteCustomFood(food.id!),
        },
      ]
    );
  };

  const preview = selectedFood
    ? {
        calories: Math.round(selectedFood.calories * (parseInt(gramAmount) || 0) / 100),
        protein:  Math.round(selectedFood.protein  * (parseInt(gramAmount) || 0) / 100),
        carbs:    Math.round(selectedFood.carbs    * (parseInt(gramAmount) || 0) / 100),
        fat:      Math.round(selectedFood.fat      * (parseInt(gramAmount) || 0) / 100),
      }
    : null;

  // ─────────────────── Meal Builder ───────────────────
  const openCreateMeal = () => {
    setEditingMeal(null);
    setMealName('');
    setIngredients([]);
    setIngFoodSearch('');
    setMealBuilderOpen(true);
  };

  const openEditMeal = (meal: CustomMeal) => {
    setEditingMeal(meal);
    setMealName(meal.name);
    setIngredients([...meal.ingredients]);
    setIngFoodSearch('');
    setMealBuilderOpen(true);
  };

  const mealTotals = ingredients.reduce(
    (acc, ing) => ({
      calories: acc.calories + Math.round(ing.caloriesPer100 * ing.amountGrams / 100),
      protein:  acc.protein  + Math.round(ing.proteinPer100  * ing.amountGrams / 100),
      carbs:    acc.carbs    + Math.round(ing.carbsPer100    * ing.amountGrams / 100),
      fat:      acc.fat      + Math.round(ing.fatPer100      * ing.amountGrams / 100),
      grams:    acc.grams    + ing.amountGrams,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, grams: 0 }
  );

  const saveMeal = async () => {
    if (!mealName.trim()) {
      Alert.alert('Nome obrigatório', 'Dê um nome para a refeição.');
      return;
    }
    if (ingredients.length === 0) {
      Alert.alert('Sem ingredientes', 'Adicione ao menos um alimento à refeição.');
      return;
    }
    const payload = {
      name: mealName.trim(),
      ingredients,
      totalCalories: mealTotals.calories,
      totalProtein:  mealTotals.protein,
      totalCarbs:    mealTotals.carbs,
      totalFat:      mealTotals.fat,
      totalGrams:    mealTotals.grams,
    };
    if (editingMeal) {
      await updateCustomMeal(editingMeal.id, payload);
    } else {
      await addCustomMeal(payload);
    }
    setMealBuilderOpen(false);
  };

  const confirmDeleteMeal = (meal: CustomMeal) => {
    Alert.alert(
      'Excluir Refeição',
      `Deseja excluir "${meal.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => deleteCustomMeal(meal.id) },
      ]
    );
  };

  const openAddIngredient = (food: Food) => {
    setAddingIngredient(food);
    setIngGrams('100');
  };

  const confirmAddIngredient = () => {
    if (!addingIngredient) return;
    const grams = parseInt(ingGrams, 10);
    if (isNaN(grams) || grams <= 0) return;
    setIngredients(prev => [
      ...prev,
      {
        foodId:         addingIngredient.id || '',
        foodName:       addingIngredient.name,
        amountGrams:    grams,
        caloriesPer100: addingIngredient.calories,
        proteinPer100:  addingIngredient.protein,
        carbsPer100:    addingIngredient.carbs,
        fatPer100:      addingIngredient.fat,
      },
    ]);
    setAddingIngredient(null);
  };

  const removeIngredient = (index: number) => {
    setIngredients(prev => prev.filter((_, i) => i !== index));
  };

  const ingSearch = ingFoodSearch.toLowerCase();
  const ingFilteredFoods = customFoods.filter(f =>
    f.name.toLowerCase().includes(ingSearch)
  );

  // ─────────────────── Render ───────────────────

  const renderFoodItem = ({ item }: { item: Food }) => {
    const isCustom = customFoods.some(f => f.id === item.id);
    const isApi = item.id?.startsWith('off-');
    const isStatic = item.id?.startsWith('st-');
    const dominantColor = getDominantColor(item);

    return (
      <TouchableOpacity
        style={[styles.foodCard, { borderLeftColor: dominantColor, borderLeftWidth: 4 }]}
        onPress={() => openAddFood(item)}
        activeOpacity={0.75}
      >
        <View style={styles.foodCardContent}>
          <View style={[styles.foodIconBg, isApi && { backgroundColor: theme.colors.surfaceElevated }]}>
            {isApi ? (
               <Globe size={16} color={theme.colors.textMuted} strokeWidth={2.5} />
            ) : (
               <Apple size={16} color={theme.colors.primary} strokeWidth={2.5} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.foodName}>{item.name}</Text>
            <Text style={styles.foodSub}>100g • {item.calories} kcal</Text>
            <View style={styles.macroBadgeRow}>
              <MacroBadge label="P" value={item.protein} color={theme.colors.protein} />
              <MacroBadge label="C" value={item.carbs}   color={theme.colors.carbs} />
              <MacroBadge label="G" value={item.fat}     color={theme.colors.fat} />
            </View>
          </View>
          <View style={styles.foodActions}>
            {isCustom && (
              <>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => openEditFood(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Pencil size={14} color={theme.colors.textMuted} strokeWidth={2} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconBtn, { backgroundColor: theme.colors.error + '22' }]}
                  onPress={() => confirmDeleteFood(item)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Trash2 size={14} color={theme.colors.error} strokeWidth={2} />
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity
              style={styles.quickAddBtn}
              onPress={() => openAddFood(item)}
            >
              <Plus size={18} color={theme.colors.primary} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderMealItem = ({ item }: { item: CustomMeal }) => (
    <View style={styles.mealCard}>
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
            <MacroBadge label="P" value={item.totalProtein} color={theme.colors.protein} />
            <MacroBadge label="C" value={item.totalCarbs}   color={theme.colors.carbs} />
            <MacroBadge label="G" value={item.totalFat}     color={theme.colors.fat} />
          </View>
        </View>
        <View style={styles.foodActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => openEditMeal(item)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Pencil size={14} color={theme.colors.textMuted} strokeWidth={2} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.colors.error + '22' }]}
            onPress={() => confirmDeleteMeal(item)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Trash2 size={14} color={theme.colors.error} strokeWidth={2} />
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
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Main Tabs */}
      <View style={styles.mainTabRow}>
        <TouchableOpacity
          style={[styles.mainTab, mainTab === 'foods' && styles.mainTabActive]}
          onPress={() => setMainTab('foods')}
        >
          <Apple size={15} color={mainTab === 'foods' ? '#fff' : theme.colors.textMuted} strokeWidth={2.5} />
          <Text style={[styles.mainTabText, mainTab === 'foods' && styles.mainTabTextActive]}>
            Alimentos
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.mainTab, mainTab === 'meals' && styles.mainTabActive]}
          onPress={() => setMainTab('meals')}
        >
          <UtensilsCrossed size={15} color={mainTab === 'meals' ? '#fff' : theme.colors.textMuted} strokeWidth={2.5} />
          <Text style={[styles.mainTabText, mainTab === 'meals' && styles.mainTabTextActive]}>
            Refeições
          </Text>
        </TouchableOpacity>
      </View>

      {mainTab === 'foods' ? (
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
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')}>
                <X size={16} color={theme.colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
            )}
          </View>

          {isSearchingApi && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 8 }}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>Buscando na web...</Text>
            </View>
          )}

          <FlatList
            data={[...filteredFoods, ...apiResults]}
            keyExtractor={(item, i) => `${item.id}-${i}`}
            renderItem={renderFoodItem}
            style={{ flex: 1 }}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={() => (
              <>
                {filteredFoods.length > 0 && (
                  <Text style={styles.listSection}>BIBLIOTECA LOCAL</Text>
                )}
              </>
            )}
            ListFooterComponent={() => (
               <View style={{ height: 100 }} />
            )}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Apple size={48} color={theme.colors.borderLight} strokeWidth={1.5} />
                <Text style={styles.emptyTitle}>Nenhum alimento encontrado</Text>
                <Text style={styles.emptySubtitle}>
                  Crie um alimento personalizado abaixo
                </Text>
              </View>
            }
          />

          <View style={[styles.bottomArea, { paddingBottom: insets.bottom + theme.spacing.m }]}>
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => navigation.navigate('AddCustom')}
            >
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
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <UtensilsCrossed size={48} color={theme.colors.borderLight} strokeWidth={1.5} />
                <Text style={styles.emptyTitle}>Nenhuma refeição criada</Text>
                <Text style={styles.emptySubtitle}>
                  Monte sua refeição com alimentos da biblioteca
                </Text>
              </View>
            }
          />

          <View style={[styles.bottomArea, { paddingBottom: insets.bottom + theme.spacing.m }]}>
            <TouchableOpacity style={styles.createBtn} onPress={openCreateMeal}>
              <Plus size={18} color="#fff" strokeWidth={2.5} />
              <Text style={styles.createBtnText}>Criar Refeição</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* ── Modal: add food to daily meal ── */}
      <Modal visible={!!selectedFood} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setSelectedFood(null)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />

            <Text style={styles.modalTitle}>{selectedFood?.name}</Text>
            <Text style={styles.modalSubtitle}>Informe a quantidade em gramas</Text>

            <View style={styles.gramRow}>
              <TextInput
                style={styles.gramInput}
                keyboardType="numeric"
                value={gramAmount}
                onChangeText={setGramAmount}
                maxLength={4}
                autoFocus
              />
              <Text style={styles.gramUnit}>gramas</Text>
            </View>

            {preview && (
              <View style={styles.previewRow}>
                {[
                  { l: 'Calorias', v: preview.calories, u: 'kcal', c: theme.colors.calories },
                  { l: 'Proteína', v: preview.protein,  u: 'g',    c: theme.colors.protein },
                  { l: 'Carb.',   v: preview.carbs,    u: 'g',    c: theme.colors.carbs },
                  { l: 'Gordura', v: preview.fat,       u: 'g',    c: theme.colors.fat },
                ].map(item => (
                  <View key={item.l} style={styles.previewItem}>
                    <Text style={[styles.previewValue, { color: item.c }]}>{item.v}</Text>
                    <Text style={styles.previewUnit}>{item.u}</Text>
                    <Text style={styles.previewLabel}>{item.l}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSelectedFood(null)}>
                <Text style={styles.cancelTxt}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={confirmAddFood}>
                <Check size={16} color="#fff" strokeWidth={2.5} />
                <Text style={styles.confirmTxt}>Adicionar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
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
          <View style={styles.mealBuilderSheet}>
            {/* Header */}
            <View style={styles.mealBuilderHeader}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setMealBuilderOpen(false)}
              >
                <X size={20} color={theme.colors.textSecondary} strokeWidth={2} />
              </TouchableOpacity>
              <Text style={styles.mealBuilderTitle}>
                {editingMeal ? 'Editar Refeição' : 'Nova Refeição'}
              </Text>
              <TouchableOpacity style={styles.saveMealBtn} onPress={saveMeal}>
                <Check size={18} color="#fff" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            {/* Meal name input */}
            <View style={styles.mealNameRow}>
              <BookOpen size={16} color={theme.colors.primary} strokeWidth={2} />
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
                  { l: 'Kcal', v: mealTotals.calories, c: theme.colors.calories },
                  { l: 'Prot', v: mealTotals.protein,  c: theme.colors.protein },
                  { l: 'Carb', v: mealTotals.carbs,    c: theme.colors.carbs },
                  { l: 'Gord', v: mealTotals.fat,      c: theme.colors.fat },
                ].map(t => (
                  <View key={t.l} style={styles.mealTotalItem}>
                    <Text style={[styles.mealTotalVal, { color: t.c }]}>{t.v}</Text>
                    <Text style={styles.mealTotalLabel}>{t.l}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Ingredients list */}
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {ingredients.length > 0 && (
                <View style={styles.ingSection}>
                  <Text style={styles.listSection}>INGREDIENTES</Text>
                  {ingredients.map((ing, idx) => {
                    const ingCals = Math.round(ing.caloriesPer100 * ing.amountGrams / 100);
                    return (
                      <View key={idx} style={styles.ingRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.ingName}>{ing.foodName}</Text>
                          <Text style={styles.ingSub}>{ing.amountGrams}g • {ingCals} kcal</Text>
                        </View>
                        <TouchableOpacity
                          style={styles.ingRemoveBtn}
                          onPress={() => removeIngredient(idx)}
                        >
                          <Minus size={14} color={theme.colors.error} strokeWidth={2.5} />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Search to add ingredient */}
              <Text style={[styles.listSection, { marginTop: 12 }]}>ADICIONAR ALIMENTO</Text>
              <View style={[styles.searchBar, { marginHorizontal: 0, marginBottom: 8 }]}>
                <Search size={14} color={theme.colors.textMuted} strokeWidth={2} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar alimento..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={ingFoodSearch}
                  onChangeText={setIngFoodSearch}
                  autoCapitalize="none"
                />
              </View>

              {ingFilteredFoods.map(food => (
                <TouchableOpacity
                  key={food.id}
                  style={[styles.foodCard, { marginBottom: 8 }]}
                  onPress={() => openAddIngredient(food)}
                  activeOpacity={0.75}
                >
                  <View style={styles.foodCardContent}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.foodName}>{food.name}</Text>
                      <Text style={styles.foodSub}>100g • {food.calories} kcal</Text>
                    </View>
                    <View style={styles.quickAddBtn}>
                      <Plus size={16} color={theme.colors.primary} strokeWidth={2.5} />
                    </View>
                  </View>
                </TouchableOpacity>
              ))}

              {ingFilteredFoods.length === 0 && (
                <View style={[styles.emptyState, { paddingTop: 24 }]}>
                  <Text style={styles.emptySubtitle}>
                    Nenhum alimento encontrado. Crie um na aba Alimentos.
                  </Text>
                </View>
              )}

              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </View>

        {/* ── Modal: gram picker for ingredient ── */}
        <Modal visible={!!addingIngredient} transparent animationType="fade">
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalOverlay}
          >
            <TouchableOpacity
              style={{ flex: 1 }}
              activeOpacity={1}
              onPress={() => setAddingIngredient(null)}
            />
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>{addingIngredient?.name}</Text>
              <Text style={styles.modalSubtitle}>Quantidade em gramas</Text>
              <View style={styles.gramRow}>
                <TextInput
                  style={styles.gramInput}
                  keyboardType="numeric"
                  value={ingGrams}
                  onChangeText={setIngGrams}
                  maxLength={4}
                  autoFocus
                />
                <Text style={styles.gramUnit}>gramas</Text>
              </View>
              {addingIngredient && (
                <View style={styles.previewRow}>
                  {[
                    { l: 'Kcal', v: Math.round(addingIngredient.calories * (parseInt(ingGrams)||0) / 100), c: theme.colors.calories },
                    { l: 'Prot', v: Math.round(addingIngredient.protein  * (parseInt(ingGrams)||0) / 100), c: theme.colors.protein },
                    { l: 'Carb', v: Math.round(addingIngredient.carbs    * (parseInt(ingGrams)||0) / 100), c: theme.colors.carbs },
                    { l: 'Gord', v: Math.round(addingIngredient.fat      * (parseInt(ingGrams)||0) / 100), c: theme.colors.fat },
                  ].map(item => (
                    <View key={item.l} style={styles.previewItem}>
                      <Text style={[styles.previewValue, { color: item.c }]}>{item.v}</Text>
                      <Text style={styles.previewLabel}>{item.l}</Text>
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setAddingIngredient(null)}>
                  <Text style={styles.cancelTxt}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.confirmBtn} onPress={confirmAddIngredient}>
                  <Plus size={16} color="#fff" strokeWidth={2.5} />
                  <Text style={styles.confirmTxt}>Adicionar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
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
  onSave: (updated: Omit<Food, 'id'>) => void;
}

function EditFoodModal({ food, onClose, onSave }: EditFoodModalProps) {
  const [name, setName]         = useState('');
  const [protein, setProtein]   = useState('');
  const [carbs, setCarbs]       = useState('');
  const [fat, setFat]           = useState('');

  React.useEffect(() => {
    if (food) {
      setName(food.name);
      setProtein(String(food.protein));
      setCarbs(String(food.carbs));
      setFat(String(food.fat));
    }
  }, [food]);

  const autoCalories = calcFromMacros(
    parseFloat(protein) || 0,
    parseFloat(carbs) || 0,
    parseFloat(fat) || 0,
  );

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Nome obrigatório', 'Informe o nome do alimento.');
      return;
    }
    onSave({
      name: name.trim(),
      protein: parseFloat(protein) || 0,
      carbs:   parseFloat(carbs)   || 0,
      fat:     parseFloat(fat)     || 0,
      calories: autoCalories,
    });
  };

  return (
    <Modal visible={!!food} transparent animationType="slide">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={[styles.modalSheet, { paddingBottom: Platform.OS === 'ios' ? 32 : 24 }]}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Editar Alimento</Text>
          <Text style={styles.modalSubtitle}>Valores por 100g</Text>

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
              { label: 'PROTEÍNA', val: protein, set: setProtein, color: theme.colors.protein },
              { label: 'CARBS', val: carbs, set: setCarbs, color: theme.colors.carbs },
              { label: 'GORDURA', val: fat, set: setFat, color: theme.colors.fat },
            ].map(f => (
              <View key={f.label} style={{ flex: 1 }}>
                <Text style={[styles.editLabel, { color: f.color }]}>{f.label}</Text>
                <TextInput
                  style={[styles.editInput, { borderColor: f.color + '44' }]}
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
            <FlameKindling size={16} color={theme.colors.calories} strokeWidth={2} />
            <Text style={styles.autoCalLabel}>Calorias calculadas:</Text>
            <Text style={[styles.autoCalValue, { color: theme.colors.calories }]}>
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  // ── Main Tabs ──
  mainTabRow: {
    flexDirection: 'row',
    marginHorizontal: theme.spacing.m,
    marginTop: theme.spacing.m,
    marginBottom: theme.spacing.s,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.m,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  mainTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: theme.borderRadius.s,
    gap: 6,
  },
  mainTabActive: {
    backgroundColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  mainTabText: {
    fontSize: theme.fontSize.s,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  mainTabTextActive: {
    color: '#fff',
  },

  // ── Search ──
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    letterSpacing: 1.5,
    paddingHorizontal: theme.spacing.m,
    marginBottom: 8,
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: theme.spacing.m,
    paddingBottom: 100,
  },

  // ── Food Card ──
  foodCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.m,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    overflow: 'hidden',
  },
  foodCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.m,
    gap: 10,
  },
  foodIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.primary + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.colors.secondary + '22',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  foodName: {
    fontSize: theme.fontSize.m,
    fontWeight: '600',
    color: theme.colors.text,
  },
  foodSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
    marginBottom: 6,
  },
  macroBadgeRow: { flexDirection: 'row' },
  foodActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: theme.colors.surfaceSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.primaryGlow,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Meal Card ──
  mealCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.m,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    overflow: 'hidden',
  },
  mealCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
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
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: theme.fontSize.l,
    fontWeight: '700',
    color: theme.colors.text,
  },
  emptySubtitle: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 40,
  },

  // ── Bottom Area ──
  bottomArea: {
    padding: theme.spacing.m,
    backgroundColor: theme.colors.background,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.l,
    gap: 8,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  createBtnText: {
    color: '#fff',
    fontSize: theme.fontSize.m,
    fontWeight: '700',
  },

  // ── Modal ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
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
    alignSelf: 'center',
    marginBottom: theme.spacing.m,
  },
  modalTitle: {
    fontSize: theme.fontSize.l,
    fontWeight: '800',
    color: theme.colors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: theme.fontSize.s,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginBottom: theme.spacing.l,
  },
  gramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.m,
    gap: 12,
  },
  gramInput: {
    backgroundColor: theme.colors.surfaceSelected,
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: '800',
    padding: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    width: 100,
    textAlign: 'center',
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },
  gramUnit: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.l,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: theme.borderRadius.m,
    padding: theme.spacing.m,
    marginBottom: theme.spacing.l,
  },
  previewItem: { alignItems: 'center' },
  previewValue: { fontSize: theme.fontSize.l, fontWeight: '800' },
  previewUnit:  { fontSize: 10, color: theme.colors.textMuted, marginTop: -2 },
  previewLabel: { fontSize: 10, color: theme.colors.textSecondary, marginTop: 4 },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    padding: theme.spacing.m,
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: theme.borderRadius.m,
  },
  cancelTxt: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.m,
    fontWeight: '600',
  },
  confirmBtn: {
    flex: 2,
    flexDirection: 'row',
    padding: theme.spacing.m,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.m,
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
    gap: 6,
  },
  confirmTxt: {
    color: '#fff',
    fontSize: theme.fontSize.m,
    fontWeight: '700',
  },

  // ── Edit Food Modal ──
  editFieldRow: {
    marginBottom: theme.spacing.m,
  },
  editLabel: {
    fontSize: 10,
    fontWeight: '700',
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
    flexDirection: 'row',
    gap: 8,
    marginBottom: theme.spacing.m,
  },
  autoCalRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontWeight: '800',
  },

  // ── Meal Builder ──
  mealBuilderOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  mealBuilderSheet: {
    flex: 1,
    marginTop: 60,
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  mealBuilderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.m,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealBuilderTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: theme.fontSize.l,
    fontWeight: '800',
    color: theme.colors.text,
  },
  saveMealBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.primary,
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 4,
  },
  mealNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontWeight: '600',
  },
  mealTotalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: theme.colors.surface,
    marginHorizontal: theme.spacing.m,
    marginBottom: theme.spacing.m,
    borderRadius: theme.borderRadius.m,
    padding: theme.spacing.m,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  mealTotalItem: { alignItems: 'center' },
  mealTotalVal: {
    fontSize: theme.fontSize.xl,
    fontWeight: '800',
  },
  mealTotalLabel: {
    fontSize: 10,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  ingSection: { marginBottom: 4 },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.m,
    paddingVertical: theme.spacing.s,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  ingName: {
    fontSize: theme.fontSize.m,
    fontWeight: '600',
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
    backgroundColor: theme.colors.error + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
