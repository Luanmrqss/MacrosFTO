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

/**
 * Banco de dados estático baseado em valores médios da Tabela TACO/IBGE e TBCA.
 * Macros são SEMPRE referentes a 100g do alimento preparado (cozido/grelhado).
 * servingSize e servingUnit são sugestões de porções reais para facilitar o uso.
 * Padronizado para 'g' ou 'ml' internamente para precisão nos cálculos.
 */
export const staticFoodDatabase: StaticFood[] = [
  // --- PROTEÍNAS (Carnes, Ovos, Laticínios) ---
  { id: 'st-p-01', name: 'Peito de Frango Grelhado', calories: 159, protein: 32, carbs: 0, fat: 2.5, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-02', name: 'Sobrecoxa de Frango Assada', calories: 233, protein: 29, carbs: 0, fat: 12, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-03', name: 'Ovo Cozido (1 un médio)', calories: 155, protein: 13, carbs: 1, fat: 10, servingSize: 50, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-04', name: 'Ovo Frito (1 un médio)', calories: 240, protein: 13, carbs: 1, fat: 20, servingSize: 50, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-06', name: 'Carne Moída Patinho', calories: 219, protein: 36, carbs: 0, fat: 7.3, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-07', name: 'Bife de Coxão Mole Grelhado', calories: 219, protein: 32, carbs: 0, fat: 9, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-08', name: 'Contra Filé Grelhado', calories: 278, protein: 30, carbs: 0, fat: 17, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-11', name: 'Tilápia Grelhada', calories: 128, protein: 26, carbs: 0, fat: 2.7, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-12', name: 'Salmão Grelhado', calories: 208, protein: 20, carbs: 0, fat: 13, servingSize: 100, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-13', name: 'Atum em Conserva', calories: 116, protein: 26, carbs: 0, fat: 0.8, servingSize: 60, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-14', name: 'Whey Protein (1 scoop)', calories: 383, protein: 80, carbs: 10, fat: 3, servingSize: 30, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-15', name: 'Leite Integral (1 copo)', calories: 60, protein: 3, carbs: 5, fat: 3, servingSize: 200, servingUnit: 'ml', category: 'protein' },
  { id: 'st-p-16', name: 'Leite Desnatado (1 copo)', calories: 35, protein: 3, carbs: 5, fat: 0, servingSize: 200, servingUnit: 'ml', category: 'protein' },
  { id: 'st-p-17', name: 'Iogurte Natural (1 pote)', calories: 63, protein: 3.5, carbs: 5, fat: 3.3, servingSize: 170, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-18', name: 'Queijo Minas Frescal (1 fatia)', calories: 243, protein: 17, carbs: 3.2, fat: 18, servingSize: 30, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-19', name: 'Queijo Mussarela (1 fatia)', calories: 330, protein: 23, carbs: 3, fat: 25, servingSize: 20, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-20', name: 'Queijo Prato (1 fatia)', calories: 350, protein: 23, carbs: 2, fat: 28, servingSize: 20, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-21', name: 'Presunto Cozido (1 fatia)', calories: 95, protein: 14, carbs: 2, fat: 3.5, servingSize: 15, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-22', name: 'Peito de Peru (1 fatia)', calories: 105, protein: 21, carbs: 1, fat: 2, servingSize: 15, servingUnit: 'g', category: 'protein' },
  { id: 'st-p-25', name: 'Requeijão (1 colher sopa)', calories: 266, protein: 10, carbs: 3, fat: 25, servingSize: 30, servingUnit: 'g', category: 'protein' },

  // --- CARBOIDRATOS (Arroz, Feijão, Tubérculos, Massas) ---
  { id: 'st-c-01', name: 'Arroz Branco Cozido', calories: 128, protein: 2.5, carbs: 28, fat: 0.2, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-02', name: 'Arroz Integral Cozido', calories: 124, protein: 2.6, carbs: 25, fat: 1, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-03', name: 'Feijão Carioca Cozido', calories: 76, protein: 4.8, carbs: 14, fat: 0.5, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-04', name: 'Feijão Preto Cozido', calories: 77, protein: 4.5, carbs: 14, fat: 0.5, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-05', name: 'Mandioca Cozida', calories: 125, protein: 0.6, carbs: 30, fat: 0.3, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-06', name: 'Batata Doce Cozida', calories: 77, protein: 0.6, carbs: 18, fat: 0.1, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-07', name: 'Batata Inglesa Cozida', calories: 52, protein: 1.2, carbs: 12, fat: 0, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-08', name: 'Cuscuz de Milho', calories: 113, protein: 2.3, carbs: 25, fat: 0.2, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-09', name: 'Goma de Tapioca (1 colher)', calories: 240, protein: 0, carbs: 60, fat: 0, servingSize: 20, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-10', name: 'Macarrão Cozido', calories: 158, protein: 5.8, carbs: 31, fat: 0.9, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-12', name: 'Pão Francês (1 un)', calories: 300, protein: 9, carbs: 58, fat: 3, servingSize: 50, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-13', name: 'Pão de Forma (1 fatia)', calories: 250, protein: 12, carbs: 44, fat: 3, servingSize: 25, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-14', name: 'Aveia em Flocos', calories: 350, protein: 14, carbs: 57, fat: 7, servingSize: 30, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-15', name: 'Granola', calories: 420, protein: 10, carbs: 65, fat: 14, servingSize: 40, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-19', name: 'Milho Verde Cozido', calories: 100, protein: 3, carbs: 20, fat: 2, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-20', name: 'Grão de Bico Cozido', calories: 160, protein: 9, carbs: 27, fat: 3, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-21', name: 'Lentilha Cozida', calories: 116, protein: 9, carbs: 20, fat: 0.5, servingSize: 100, servingUnit: 'g', category: 'carbs' },
  { id: 'st-c-22', name: 'Pipoca (1 xícara)', calories: 387, protein: 13, carbs: 78, fat: 4.5, servingSize: 10, servingUnit: 'g', category: 'carbs' },

  // --- FRUTAS ---
  { id: 'st-f-01', name: 'Banana Prata (1 un)', calories: 89, protein: 1.3, carbs: 23, fat: 0.3, servingSize: 100, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-02', name: 'Banana Nanica (1 un)', calories: 92, protein: 1.4, carbs: 24, fat: 0.4, servingSize: 100, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-03', name: 'Maçã Fuji (1 un)', calories: 52, protein: 0.3, carbs: 14, fat: 0.2, servingSize: 150, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-04', name: 'Mamão Papaia (1/2 un)', calories: 43, protein: 0.5, carbs: 11, fat: 0.1, servingSize: 150, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-05', name: 'Laranja Pêra (1 un)', calories: 47, protein: 1, carbs: 12, fat: 0.1, servingSize: 150, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-06', name: 'Manga Palmer (1 un)', calories: 60, protein: 0.8, carbs: 15, fat: 0.3, servingSize: 300, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-07', name: 'Melancia (1 fatia)', calories: 30, protein: 0.6, carbs: 8, fat: 0.2, servingSize: 200, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-08', name: 'Abacaxi (1 fatia)', calories: 48, protein: 0.5, carbs: 12, fat: 0.1, servingSize: 80, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-09', name: 'Uva Niágara (10 un)', calories: 68, protein: 0.8, carbs: 17, fat: 0.3, servingSize: 100, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-10', name: 'Morango (10 un)', calories: 30, protein: 0.8, carbs: 7, fat: 0.3, servingSize: 120, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-12', name: 'Abacate (1 fatia)', calories: 160, protein: 2, carbs: 9, fat: 15, servingSize: 100, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-13', name: 'Melão (1 fatia)', calories: 34, protein: 0.8, carbs: 8, fat: 0, servingSize: 100, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-14', name: 'Pêra (1 un)', calories: 57, protein: 0.4, carbs: 15, fat: 0.1, servingSize: 150, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-15', name: 'Limão (1 un)', calories: 29, protein: 1, carbs: 9, fat: 0.3, servingSize: 50, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-16', name: 'Kiwi (1 un)', calories: 61, protein: 1.1, carbs: 15, fat: 0.5, servingSize: 75, servingUnit: 'g', category: 'fruit' },
  { id: 'st-f-17', name: 'Goiaba (1 un)', calories: 68, protein: 2.5, carbs: 14, fat: 1, servingSize: 150, servingUnit: 'g', category: 'fruit' },

  // --- VEGETAIS E LEGUMES ---
  { id: 'st-v-01', name: 'Brócolis Cozido (1 xícara)', calories: 25, protein: 2.1, carbs: 4.4, fat: 0.5, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-02', name: 'Tomate (1 un médio)', calories: 18, protein: 1.1, carbs: 3.5, fat: 0.2, servingSize: 80, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-03', name: 'Alface (5 folhas)', calories: 15, protein: 1.3, carbs: 2.8, fat: 0.2, servingSize: 40, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-04', name: 'Cenoura Cozida', calories: 35, protein: 0.8, carbs: 8, fat: 0.2, servingSize: 50, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-05', name: 'Abobrinha Cozida', calories: 15, protein: 1.1, carbs: 3, fat: 0.2, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-07', name: 'Beterraba Cozida', calories: 44, protein: 1.3, carbs: 10, fat: 0.1, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-08', name: 'Vagem Cozida', calories: 35, protein: 1.8, carbs: 8, fat: 0.1, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-10', name: 'Abóbora Cabotiá', calories: 48, protein: 1, carbs: 11, fat: 0.5, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-11', name: 'Pepino (1 un médio)', calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, servingSize: 150, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-12', name: 'Cebola (1 un pequena)', calories: 40, protein: 1.1, carbs: 9, fat: 0.1, servingSize: 50, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-13', name: 'Espinafre Cozido', calories: 23, protein: 3, carbs: 3.6, fat: 0.4, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-14', name: 'Couve-Manteiga (1 xícara)', calories: 90, protein: 3, carbs: 10, fat: 5, servingSize: 50, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-15', name: 'Berinjela Cozida', calories: 25, protein: 1, carbs: 6, fat: 0.2, servingSize: 100, servingUnit: 'g', category: 'veg' },
  { id: 'st-v-16', name: 'Couve-Flor Cozida', calories: 25, protein: 2, carbs: 5, fat: 0.3, servingSize: 100, servingUnit: 'g', category: 'veg' },

  // --- GORDURAS E OLEAGINOSAS ---
  { id: 'st-g-01', name: 'Azeite de Oliva (1 colher)', calories: 884, protein: 0, carbs: 0, fat: 100, servingSize: 13, servingUnit: 'ml', category: 'fats' },
  { id: 'st-g-02', name: 'Manteiga (1 ponta faca)', calories: 717, protein: 0.8, carbs: 0, fat: 81, servingSize: 10, servingUnit: 'g', category: 'fats' },
  { id: 'st-g-03', name: 'Pasta de Amendoim (1 colher)', calories: 590, protein: 25, carbs: 20, fat: 50, servingSize: 15, servingUnit: 'g', category: 'fats' },
  { id: 'st-g-04', name: 'Castanha do Pará (1 un)', calories: 656, protein: 14, carbs: 12, fat: 66, servingSize: 5, servingUnit: 'g', category: 'fats' },
  { id: 'st-g-05', name: 'Amêndoa (10 un)', calories: 579, protein: 21, carbs: 22, fat: 50, servingSize: 12, servingUnit: 'g', category: 'fats' },
  { id: 'st-g-06', name: 'Castanha de Caju (10 un)', calories: 553, protein: 18, carbs: 30, fat: 44, servingSize: 20, servingUnit: 'g', category: 'fats' },
  { id: 'st-g-07', name: 'Nozes (5 un)', calories: 654, protein: 15, carbs: 14, fat: 65, servingSize: 20, servingUnit: 'g', category: 'fats' },
  { id: 'st-g-08', name: 'Óleo de Coco (1 colher)', calories: 862, protein: 0, carbs: 0, fat: 100, servingSize: 13, servingUnit: 'ml', category: 'fats' },
];
