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
 * Valores referentes a 100g do alimento preparado (cozido/grelhado) exceto se indicado.
 */
export const staticFoodDatabase: StaticFood[] = [
  // --- PROTEÍNAS (Carnes, Ovos, Laticínios) ---
  { id: 'st-p-01', name: 'Peito de Frango Grelhado', calories: 159, protein: 32, carbs: 0, fat: 2.5, category: 'protein' },
  { id: 'st-p-02', name: 'Sobrecoxa de Frango Assada (s/ pele)', calories: 233, protein: 29, carbs: 0, fat: 12, category: 'protein' },
  { id: 'st-p-03', name: 'Ovo Cozido', calories: 155, protein: 13, carbs: 1, fat: 10, category: 'protein' },
  { id: 'st-p-04', name: 'Ovo Frito', calories: 240, protein: 13, carbs: 1, fat: 20, category: 'protein' },
  { id: 'st-p-05', name: 'Omelete Simples (2 ovos)', calories: 170, protein: 13, carbs: 1.5, fat: 12, category: 'protein' },
  { id: 'st-p-06', name: 'Carne Moída Patinho Cozido', calories: 219, protein: 36, carbs: 0, fat: 7.3, category: 'protein' },
  { id: 'st-p-07', name: 'Bife de Coxão Mole Grelhado', calories: 219, protein: 32, carbs: 0, fat: 9, category: 'protein' },
  { id: 'st-p-08', name: 'Bife de Contra Filé Grelhado', calories: 278, protein: 30, carbs: 0, fat: 17, category: 'protein' },
  { id: 'st-p-09', name: 'Picanha Grelhada (sem gordura)', calories: 238, protein: 26, carbs: 0, fat: 15, category: 'protein' },
  { id: 'st-p-10', name: 'Lombo de Porco Grelhado', calories: 210, protein: 31, carbs: 0, fat: 8.5, category: 'protein' },
  { id: 'st-p-11', name: 'Tilápia Grelhada', calories: 128, protein: 26, carbs: 0, fat: 2.7, category: 'protein' },
  { id: 'st-p-12', name: 'Salmão Grelhado', calories: 220, protein: 24, carbs: 0, fat: 13, category: 'protein' },
  { id: 'st-p-13', name: 'Atum em Conserva (ao natural)', calories: 116, protein: 26, carbs: 0, fat: 0.8, category: 'protein' },
  { id: 'st-p-14', name: 'Whey Protein (Dose 30g)', calories: 115, protein: 24, carbs: 3, fat: 1, category: 'protein' },
  { id: 'st-p-15', name: 'Leite Integral (200ml)', calories: 120, protein: 6, carbs: 10, fat: 6, category: 'protein' },
  { id: 'st-p-16', name: 'Leite Desnatado (200ml)', calories: 70, protein: 6, carbs: 10, fat: 0, category: 'protein' },
  { id: 'st-p-17', name: 'Iogurte Natural Integral', calories: 63, protein: 3.5, carbs: 5, fat: 3.3, category: 'protein' },
  { id: 'st-p-18', name: 'Queijo Minas Frescal', calories: 243, protein: 17, carbs: 3.2, fat: 18, category: 'protein' },
  { id: 'st-p-19', name: 'Queijo Mussarela', calories: 330, protein: 23, carbs: 3, fat: 25, category: 'protein' },
  { id: 'st-p-20', name: 'Requeijão Cremoso (30g)', calories: 80, protein: 3, carbs: 1, fat: 7.5, category: 'protein' },

  // --- CARBOIDRATOS (Arroz, Feijão, Tubérculos, Massas) ---
  { id: 'st-c-01', name: 'Arroz Branco Cozido', calories: 128, protein: 2.5, carbs: 28, fat: 0.2, category: 'carbs' },
  { id: 'st-c-02', name: 'Arroz Integral Cozido', calories: 124, protein: 2.6, carbs: 25, fat: 1, category: 'carbs' },
  { id: 'st-c-03', name: 'Feijão Carioca Cozido', calories: 76, protein: 4.8, carbs: 14, fat: 0.5, category: 'carbs' },
  { id: 'st-c-04', name: 'Feijão Preto Cozido', calories: 77, protein: 4.5, carbs: 14, fat: 0.5, category: 'carbs' },
  { id: 'st-c-05', name: 'Mandioca Cozida', calories: 125, protein: 0.6, carbs: 30, fat: 0.3, category: 'carbs' },
  { id: 'st-c-06', name: 'Batata Doce Cozida', calories: 77, protein: 0.6, carbs: 18, fat: 0.1, category: 'carbs' },
  { id: 'st-c-07', name: 'Batata Inglesa Cozida', calories: 52, protein: 1.2, carbs: 12, fat: 0, category: 'carbs' },
  { id: 'st-c-08', name: 'Cuscuz de Milho Cozido', calories: 113, protein: 2.3, carbs: 25, fat: 0.2, category: 'carbs' },
  { id: 'st-c-09', name: 'Tapioca (Pronta/Recheada)', calories: 240, protein: 0, carbs: 60, fat: 0, category: 'carbs' },
  { id: 'st-c-10', name: 'Macarrão Cozido', calories: 158, protein: 5.8, carbs: 31, fat: 0.9, category: 'carbs' },
  { id: 'st-c-11', name: 'Farofa Temperada', calories: 406, protein: 2.1, carbs: 80, fat: 9, category: 'carbs' },
  { id: 'st-c-12', name: 'Pão Francês (1 un 50g)', calories: 150, protein: 4.5, carbs: 29, fat: 1.5, category: 'carbs' },
  { id: 'st-c-13', name: 'Pão de Forma Integral', calories: 250, protein: 12, carbs: 44, fat: 3, category: 'carbs' },
  { id: 'st-c-14', name: 'Aveia em Flocos', calories: 350, protein: 14, carbs: 57, fat: 7, category: 'carbs' },
  { id: 'st-c-15', name: 'Granola Tradicional', calories: 420, protein: 10, carbs: 65, fat: 14, category: 'carbs' },
  { id: 'st-c-16', name: 'Pipoca (s/ gordura)', calories: 387, protein: 13, carbs: 78, fat: 4.5, category: 'carbs' },
  { id: 'st-c-17', name: 'Biscoito Cream Cracker', calories: 440, protein: 10, carbs: 68, fat: 14, category: 'carbs' },
  { id: 'st-c-18', name: 'Polenta Cozida', calories: 85, protein: 2, carbs: 18, fat: 0.5, category: 'carbs' },

  // --- FRUTAS ---
  { id: 'st-f-01', name: 'Banana Prata', calories: 89, protein: 1.3, carbs: 23, fat: 0.3, category: 'fruit' },
  { id: 'st-f-02', name: 'Banana Nanica', calories: 92, protein: 1.4, carbs: 24, fat: 0.4, category: 'fruit' },
  { id: 'st-f-03', name: 'Maçã Fuji c/ casca', calories: 52, protein: 0.3, carbs: 14, fat: 0.2, category: 'fruit' },
  { id: 'st-f-04', name: 'Mamão Papaia', calories: 43, protein: 0.5, carbs: 11, fat: 0.1, category: 'fruit' },
  { id: 'st-f-05', name: 'Laranja Pêra', calories: 47, protein: 1, carbs: 12, fat: 0.1, category: 'fruit' },
  { id: 'st-f-06', name: 'Manga Palmer', calories: 60, protein: 0.8, carbs: 15, fat: 0.3, category: 'fruit' },
  { id: 'st-f-07', name: 'Melancia', calories: 30, protein: 0.6, carbs: 8, fat: 0.2, category: 'fruit' },
  { id: 'st-f-08', name: 'Abacaxi Pérola', calories: 48, protein: 0.5, carbs: 12, fat: 0.1, category: 'fruit' },
  { id: 'st-f-09', name: 'Uva Niágara', calories: 68, protein: 0.8, carbs: 17, fat: 0.3, category: 'fruit' },
  { id: 'st-f-10', name: 'Morango', calories: 30, protein: 0.8, carbs: 7, fat: 0.3, category: 'fruit' },
  { id: 'st-f-11', name: 'Limão (Suco)', calories: 25, protein: 0.4, carbs: 8, fat: 0.1, category: 'fruit' },
  { id: 'st-f-12', name: 'Abacate', calories: 160, protein: 2, carbs: 9, fat: 15, category: 'fruit' },

  // --- VEGETAIS E LEGUMES ---
  { id: 'st-v-01', name: 'Brócolis Cozido', calories: 25, protein: 2.1, carbs: 4.4, fat: 0.5, category: 'veg' },
  { id: 'st-v-02', name: 'Tomate Salada', calories: 18, protein: 1.1, carbs: 3.5, fat: 0.2, category: 'veg' },
  { id: 'st-v-03', name: 'Alface Crespa', calories: 11, protein: 1.3, carbs: 1.7, fat: 0.2, category: 'veg' },
  { id: 'st-v-04', name: 'Cenoura Cozida', calories: 30, protein: 0.8, carbs: 6.7, fat: 0.2, category: 'veg' },
  { id: 'st-v-05', name: 'Abobrinha Cozida', calories: 15, protein: 1.1, carbs: 3, fat: 0.2, category: 'veg' },
  { id: 'st-v-06', name: 'Chuchu Cozido', calories: 19, protein: 0.4, carbs: 5, fat: 0.1, category: 'veg' },
  { id: 'st-v-07', name: 'Beterraba Cozida', calories: 44, protein: 1.3, carbs: 10, fat: 0.1, category: 'veg' },
  { id: 'st-v-08', name: 'Vagem Cozida', calories: 35, protein: 1.8, carbs: 8, fat: 0.1, category: 'veg' },
  { id: 'st-v-09', name: 'Espinafre Cozido', calories: 23, protein: 2.7, carbs: 3, fat: 0.5, category: 'veg' },
  { id: 'st-v-10', name: 'Abóbora Cabotiá Cozida', calories: 48, protein: 1, carbs: 11, fat: 0.5, category: 'veg' },

  // --- GORDURAS E OLEAGINOSAS ---
  { id: 'st-g-01', name: 'Azeite de Oliva (colher sopa)', calories: 120, protein: 0, carbs: 0, fat: 14, category: 'fats' },
  { id: 'st-g-02', name: 'Manteiga c/ sal', calories: 717, protein: 0.8, carbs: 0, fat: 81, category: 'fats' },
  { id: 'st-g-03', name: 'Pasta de Amendoim', calories: 590, protein: 25, carbs: 20, fat: 50, category: 'fats' },
  { id: 'st-g-04', name: 'Castanha do Pará (1 un)', calories: 27, protein: 0.5, carbs: 0.5, fat: 2.7, category: 'fats' },
  { id: 'st-g-05', name: 'Amêndoa Torrada', calories: 580, protein: 21, carbs: 20, fat: 50, category: 'fats' },
  { id: 'st-g-06', name: 'Maionese Tradicional', calories: 680, protein: 1, carbs: 3, fat: 75, category: 'fats' },
];
