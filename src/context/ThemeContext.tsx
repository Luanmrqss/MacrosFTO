import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { Theme, themes, ThemeName } from "../styles/theme";
import { SettingsService } from "../database/services/SettingsService";

interface ThemeContextType {
  theme: Theme;
  themeName: ThemeName;
  setTheme: (name: ThemeName) => Promise<void>;
  toggleTheme: () => Promise<void>;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

interface Props {
  children: ReactNode;
}

export const ThemeProvider: React.FC<Props> = ({ children }) => {
  const [themeName, setThemeName] = useState<ThemeName>("blackBlue");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const storedTheme = await SettingsService.getSetting("user_theme");
      if (storedTheme && (storedTheme === "darkLavender" || storedTheme === "blackBlue")) {
        setThemeName(storedTheme as ThemeName);
      }
    } catch (e) {
      console.error("Failed to load theme", e);
    } finally {
      setIsLoading(false);
    }
  };

  const setTheme = async (name: ThemeName) => {
    setThemeName(name);
    try {
      await SettingsService.setSetting("user_theme", name);
    } catch (e) {
      console.error("Failed to save theme", e);
    }
  };

  const toggleTheme = async () => {
    const nextTheme: ThemeName = themeName === "darkLavender" ? "blackBlue" : "darkLavender";
    await setTheme(nextTheme);
  };

  const theme = themes[themeName];

  return (
    <ThemeContext.Provider
      value={{
        theme,
        themeName,
        setTheme,
        toggleTheme,
        isDark: true, // Both current themes are dark
      }}
    >
      {!isLoading && children}
    </ThemeContext.Provider>
  );
};
