import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Keyboard,
  Image,
  Platform,
} from 'react-native';
import {
  Search,
  X,
  ChevronRight,
  Apple,
  Zap,
  Leaf,
  Droplet,
  Drumstick,
  Wheat,
  Plus,
  Info,
  Globe,
  Database,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../styles/theme';
import { staticFoodDatabase, FOOD_CATEGORIES } from '../services/foodDatabase';
import { searchOpenFoodFacts } from '../services/openFoodFacts';
import { useMacros, Food } from '../context/MacrosContext';
import { getDominantColor } from '../utils/foodUtils';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { RootStackParamList } from '../../App';

const CATEGORY_ICONS: any = {
  all: Zap,
  protein: Drumstick,
  carbs: Wheat,
  fats: Droplet,
  fruit: Apple,
  veg: Leaf,
};

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { customFoods } = useMacros();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [apiResults, setApiResults] = useState<Food[]>([]);
  const [isSearchingApi, setIsSearchingApi] = useState(false);

  // Filter static database by category OR search query
  const filteredStatic = useMemo(() => {
    let list = [...staticFoodDatabase, ...customFoods];
    
    if (searchQuery.trim()) {
      return list.filter(f => 
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (activeCategory !== 'all') {
      return list.filter(f => (f as any).category === activeCategory);
    }

    return list;
  }, [searchQuery, activeCategory, customFoods]);

  // API Search handler
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.length >= 3) {
        setIsSearchingApi(true);
        const results = await searchOpenFoodFacts(searchQuery);
        setApiResults(results);
        setIsSearchingApi(false);
      } else {
        setApiResults([]);
      }
    }, 600);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const handleFoodPress = (food: Food) => {
    // Navigate to Search screen with this food selected to choose meal and portion
    navigation.navigate('Search', { 
      preSelectedFood: food,
      mealKey: 'breakfast' // Default or let user pick inside Search
    });
  };

  const renderFoodItem = ({ item, index }: { item: Food; index: number }) => {
    const isApi = item.id?.startsWith('off-');
    const dominantColor = getDominantColor(item);
    
    return (
      <TouchableOpacity
        style={[styles.foodCard, { borderLeftColor: dominantColor, borderLeftWidth: 4 }]}
        onPress={() => handleFoodPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.foodInfo}>
          {(item as any).image ? (
            <Image source={{ uri: (item as any).image }} style={styles.foodImage} />
          ) : (
            <View style={[styles.foodIconBg, { backgroundColor: isApi ? theme.colors.surfaceElevated : theme.colors.primary + '15' }]}>
               {isApi ? <Globe size={16} color={theme.colors.textMuted} /> : <Database size={16} color={theme.colors.primary} />}
            </View>
          )}
          <View style={styles.foodTextContent}>
            <Text style={styles.foodName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.foodMacros}>
              {item.calories} kcal • P:{item.protein}g C:{item.carbs}g G:{item.fat}g
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.quickAdd} onPress={() => handleFoodPress(item)}>
          <Plus size={18} color={theme.colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Biblioteca</Text>
        <Text style={styles.subtitle}>Explore alimentos e macros</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Search size={18} color={theme.colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="O que vamos comer hoje?"
            placeholderTextColor={theme.colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Categories Scroller (only if not searching) */}
      {!searchQuery && (
        <View style={styles.categoriesWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesList}
          >
            {FOOD_CATEGORIES.map(cat => {
              const Icon = CATEGORY_ICONS[cat.id] || Zap;
              const isActive = activeCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.categoryChip, isActive && styles.categoryChipActive]}
                  onPress={() => setActiveCategory(cat.id)}
                >
                  <Icon size={14} color={isActive ? '#fff' : theme.colors.textMuted} strokeWidth={2.5} />
                  <Text style={[styles.categoryLabel, isActive && styles.categoryLabelActive]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Results List */}
      <FlatList
        data={searchQuery.length >= 3 ? [...filteredStatic, ...apiResults] : filteredStatic}
        keyExtractor={(item) => item.id || Math.random().toString()}
        renderItem={renderFoodItem}
        contentContainerStyle={[styles.resultsList, { paddingBottom: insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={() => (
          <>
            {searchQuery.length > 0 && (
              <Text style={styles.sectionTitle}>
                {searchQuery.length >= 3 ? 'Resultados da busca' : 'Sugeridos localmente'}
              </Text>
            )}
            {isSearchingApi && searchQuery.length >= 3 && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <Text style={styles.loadingText}>Buscando na web...</Text>
              </View>
            )}
          </>
        )}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            {!isSearchingApi && (
              <>
                <Info size={40} color={theme.colors.surfaceElevated} />
                <Text style={styles.emptyText}>Ops! Nenhum alimento encontrado.</Text>
                <TouchableOpacity 
                   style={styles.createCustomBtn}
                   onPress={() => navigation.navigate('AddCustom')}
                >
                  <Text style={styles.createCustomText}>Criar Alimento Personalizado</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing.m,
    paddingVertical: theme.spacing.m,
  },
  title: {
    fontSize: theme.fontSize.xxl,
    fontWeight: '800',
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: theme.fontSize.m,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  searchContainer: {
    paddingHorizontal: theme.spacing.m,
    marginBottom: theme.spacing.m,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.l,
    paddingHorizontal: theme.spacing.m,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
  },
  searchInput: {
    flex: 1,
    color: theme.colors.text,
    fontSize: theme.fontSize.m,
    marginLeft: 10,
  },
  categoriesWrapper: {
    marginBottom: theme.spacing.m,
  },
  categoriesList: {
    paddingHorizontal: theme.spacing.m,
    gap: 10,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
    gap: 6,
  },
  categoryChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  categoryLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.s,
    fontWeight: '600',
  },
  categoryLabelActive: {
    color: '#fff',
  },
  resultsList: {
    paddingHorizontal: theme.spacing.m,
  },
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: theme.spacing.m,
    marginTop: theme.spacing.s,
    textTransform: 'uppercase',
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.l,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.colors.surfaceBorder,
  },
  foodInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  foodImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    marginRight: 12,
  },
  foodIconBg: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  foodTextContent: {
    flex: 1,
  },
  foodName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.m,
    fontWeight: '600',
  },
  foodMacros: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  quickAdd: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  loadingText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.s,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: theme.colors.textMuted,
    marginTop: 10,
    fontSize: theme.fontSize.m,
    textAlign: 'center',
  },
  createCustomBtn: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  createCustomText: {
    color: theme.colors.primary,
    fontWeight: '700',
    fontSize: theme.fontSize.s,
  },
});
