import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  NavigationContainer,
  Theme as NavTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { BarChart3, Home, Library, User } from "lucide-react-native";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { MacrosProvider, Food } from "./src/context/MacrosContext";
import { ThemeProvider, useTheme } from "./src/context/ThemeContext";
import AddCustomFoodScreen from "./src/screens/AddCustomFoodScreen";
import EditProfileScreen from "./src/screens/EditProfileScreen";
import HomeScreen from "./src/screens/HomeScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import SearchFoodScreen from "./src/screens/SearchFoodScreen";
import StatsScreen from "./src/screens/StatsScreen";

export type RootStackParamList = {
  MainTabs: undefined;
  HomeTab: undefined;
  Stats: undefined;
  Library: undefined;
  ProfileTab: undefined;
  Search: { mealName?: string; mealKey?: string; preSelectedFood?: Food };
  AddCustom: undefined;
  ProfileTabScreen: undefined;
  EditProfile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const { theme } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBar || theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.borderLight,
          height: 80,
          paddingBottom: 22,
          paddingTop: 8,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => (
            <Home size={size} color={color} strokeWidth={2.5} />
          ),
        }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{
          tabBarLabel: "Estatísticas",
          tabBarIcon: ({ color, size }) => (
            <BarChart3 size={size} color={color} strokeWidth={2} />
          ),
        }}
      />
      <Tab.Screen
        name="Library"
        component={SearchFoodScreen}
        options={{
          tabBarLabel: "Biblioteca",
          tabBarIcon: ({ color, size }) => (
            <Library size={size} color={color} strokeWidth={2} />
          ),
        }}
        initialParams={{ mealKey: 'breakfast', mealName: 'Refeição' }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Perfil",
          tabBarIcon: ({ color, size }) => (
            <User size={size} color={color} strokeWidth={2} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function AppContent() {
  const { theme } = useTheme();

  const AppTheme: NavTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: theme.colors.background,
      card: theme.colors.surface,
      border: theme.colors.borderLight,
      primary: theme.colors.primary,
      text: theme.colors.text,
      notification: theme.colors.primary,
    },
  };

  return (
    <NavigationContainer theme={AppTheme}>
      <StatusBar style="light" />
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: theme.colors.surface,
          },
          headerTintColor: theme.colors.text,
          headerTitleStyle: {
            fontWeight: "700",
            fontSize: 17,
          },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Search"
          component={SearchFoodScreen}
          options={({ route }) => ({
            title: `Adicionar a ${route.params?.mealName}`,
            headerBackTitle: "Voltar",
          })}
        />
        <Stack.Screen
          name="AddCustom"
          component={AddCustomFoodScreen}
          options={{
            title: "Criar Alimento",
            headerBackTitle: "Voltar",
          }}
        />
        <Stack.Screen
          name="EditProfile"
          component={EditProfileScreen}
          options={{
            title: "Editar Perfil",
            headerBackTitle: "Voltar",
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MacrosProvider>
          <AppContent />
        </MacrosProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}


