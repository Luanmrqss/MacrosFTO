const common = {
  spacing: {
    xs: 4,
    s: 8,
    m: 16,
    l: 24,
    xl: 32,
    xxl: 48,
  },
  borderRadius: {
    s: 6,
    m: 12,
    l: 18,
    xl: 24,
    full: 9999,
  },
  fontSize: {
    xs: 11,
    s: 13,
    m: 15,
    l: 18,
    xl: 22,
    xxl: 32,
    huge: 48,
  },
};

export const darkLavender = {
  ...common,
  name: 'darkLavender',
  colors: {
    background: "#12121E",
    surface: "#1E1E2D",
    surfaceElevated: "#252538",
    surfaceSelected: "#2E2E42",
    surfaceBorder: "#35354A",
    primary: "#B8A1E6",
    primaryLight: "#D1C4E9",
    primaryGlow: "rgba(184, 161, 230, 0.2)",
    secondary: "#8FAEEB",
    accent: "#F472B6",
    calories: '#F97316',
    protein: '#4ADE80',
    carbs: '#60A5FA',
    fat: '#FBBF24',
    text: "#FFFFFF",
    textSecondary: "#8B8B9E",
    textMuted: "#5C5C70",
    error: "#F87171",
    border: "#1E1E2D",
    borderLight: "#2D2D42",
    success: "#A5D6A7",
    gradientStart: "#B8A1E6",
    gradientEnd: "#8FAEEB",
    tabBar: "#1E1E2D",
  },
};

export const blackBlue = {
  ...common,
  name: 'blackBlue',
  colors: {
    background: "#000000",
    surface: "#111111",
    surfaceElevated: "#1A1A1A",
    surfaceSelected: "#222222",
    surfaceBorder: "#2A2A2A",
    primary: "#0061ff",
    primaryLight: "#3381ff",
    primaryGlow: "rgba(0, 97, 255, 0.2)",
    secondary: "#00d2ff",
    accent: "#00FFFF",
    calories: '#F97316',
    protein: '#4ADE80',
    carbs: '#60A5FA',
    fat: '#FBBF24',
    text: "#FFFFFF",
    textSecondary: "#9CA3AF",
    textMuted: "#4B5563",
    error: "#EF4444",
    border: "#111111",
    borderLight: "#1F2937",
    success: "#10B981",
    gradientStart: "#0061ff",
    gradientEnd: "#00d2ff",
    tabBar: "#000000",
  },
};

export type Theme = typeof blackBlue;
export type ThemeName = 'blackBlue' | 'darkLavender';
export const themes = { blackBlue, darkLavender };

// Legacy export to avoid breaking everything immediately
export const theme = blackBlue;
