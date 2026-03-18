import { Food } from '../context/MacrosContext';
import { theme } from '../styles/theme';

export const getDominantColor = (food: Food) => {
  const { protein, carbs, fat } = food;
  
  if (protein === 0 && carbs === 0 && fat === 0) return theme.colors.textMuted;

  if (protein >= carbs && protein >= fat) {
    return theme.colors.protein;
  }
  if (carbs >= protein && carbs >= fat) {
    return theme.colors.carbs;
  }
  return theme.colors.fat;
};
