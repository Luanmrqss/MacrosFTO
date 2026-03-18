import { Food } from '../context/MacrosContext';

export interface StaticFood extends Food {
  category: string;
}

export const FOOD_CATEGORIES = [
  { id: 'all', label: 'Tudo', icon: 'zap' },
  { id: 'protein', label: 'Proteínas', icon: 'drumstick' },
  { id: 'carbs', label: 'Carbos', icon: 'wheat' },
  { id: 'fats', label: 'Gorduras', icon: 'droplet' },
  { id: 'fruit', label: 'Frutas', icon: 'apple' },
  { id: 'veg', label: 'Vegetais', icon: 'leaf' },
];

export const staticFoodDatabase: StaticFood[] = [
  // Proteins
  { id: 'st-1', name: 'Peito de Frango Grelhado', calories: 165, protein: 31, carbs: 0, fat: 3.6, category: 'protein' },
  { id: 'st-2', name: 'Ovo Cozido', calories: 155, protein: 13, carbs: 1.1, fat: 11, category: 'protein' },
  { id: 'st-3', name: 'Carne Moída Patinho', calories: 219, protein: 35.9, carbs: 0, fat: 7.3, category: 'protein' },
  { id: 'st-4', name: 'Tilápia Grelhada', calories: 128, protein: 26, carbs: 0, fat: 2.7, category: 'protein' },
  { id: 'st-5', name: 'Whey Protein (Dose)', calories: 380, protein: 80, carbs: 5, fat: 4, category: 'protein' },
  
  // Carbs
  { id: 'st-6', name: 'Arroz Branco Cozido', calories: 130, protein: 2.7, carbs: 28, fat: 0.3, category: 'carbs' },
  { id: 'st-7', name: 'Feijão Carioca Cozido', calories: 76, protein: 4.8, carbs: 14, fat: 0.5, category: 'carbs' },
  { id: 'st-8', name: 'Batata Doce Cozida', calories: 86, protein: 1.6, carbs: 20, fat: 0.1, category: 'carbs' },
  { id: 'st-9', name: 'Aveia em Flocos', calories: 389, protein: 16.9, carbs: 66, fat: 6.9, category: 'carbs' },
  { id: 'st-10', name: 'Pão de Forma Integral', calories: 247, protein: 12, carbs: 43, fat: 2.5, category: 'carbs' },
  { id: 'st-11', name: 'Tapioca (Goma)', calories: 240, protein: 0, carbs: 60, fat: 0, category: 'carbs' },

  // Fats
  { id: 'st-12', name: 'Azeite de Oliva', calories: 884, protein: 0, carbs: 0, fat: 100, category: 'fats' },
  { id: 'st-13', name: 'Abacate', calories: 160, protein: 2, carbs: 8.5, fat: 14.7, category: 'fats' },
  { id: 'st-14', name: 'Pasta de Amendoim', calories: 588, protein: 25, carbs: 20, fat: 50, category: 'fats' },
  { id: 'st-15', name: 'Castanha do Pará', calories: 656, protein: 14, carbs: 12, fat: 66, category: 'fats' },

  // Fruits
  { id: 'st-16', name: 'Banana Prata', calories: 89, protein: 1.1, carbs: 23, fat: 0.3, category: 'fruit' },
  { id: 'st-17', name: 'Maçã', calories: 52, protein: 0.3, carbs: 14, fat: 0.2, category: 'fruit' },
  { id: 'st-18', name: 'Mamão Papaia', calories: 43, protein: 0.5, carbs: 11, fat: 0.3, category: 'fruit' },
  { id: 'st-19', name: 'Morango', calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, category: 'fruit' },

  // Veg
  { id: 'st-20', name: 'Brócolis Cozido', calories: 35, protein: 2.4, carbs: 7.2, fat: 0.4, category: 'veg' },
  { id: 'st-21', name: 'Alface Americana', calories: 14, protein: 0.9, carbs: 2.9, fat: 0.1, category: 'veg' },
  { id: 'st-22', name: 'Tomate', calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, category: 'veg' },
  { id: 'st-23', name: 'Cenoura Crua', calories: 41, protein: 0.9, carbs: 9.6, fat: 0.2, category: 'veg' },
];
