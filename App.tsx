import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  NavigationContainer,
  Theme as NavTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import { StatusBar } from "expo-status-bar";
import { BarChart3, Home, Library, User } from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Food, MacrosProvider } from "./src/context/MacrosContext";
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
        tabBarBackground: () => (
          <View
            style={{
              flex: 1,
              borderRadius: 40,
              overflow: "hidden",
              borderWidth: 1,
              borderColor:
                theme.colors.borderLight || "rgba(255, 255, 255, 0.15)",
            }}
          >
            <BlurView
              tint="dark"
              intensity={70}
              style={StyleSheet.absoluteFill}
            />
            {/* Overlay a tint block so the theme plays along and makes it darker/less transparent */}
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: theme.colors.surface, opacity: 0.95 },
              ]}
            />
          </View>
        ),
        tabBarStyle: {
          position: "absolute",
          bottom: 25,
          left: 20,
          right: 20,
          elevation: 0, // Zera no Android para matar a sombra de iluminação superior
          backgroundColor: "transparent",
          borderRadius: 40,
          height: 65,
          borderTopWidth: 0,
          paddingBottom: 10,
          paddingTop: 10,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: 0.25,
          shadowRadius: 15,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
          paddingBottom: 5,
        },
        tabBarItemStyle: {
          justifyContent: "center",
          alignItems: "center",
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
        initialParams={{ mealKey: "breakfast", mealName: "Refeição" }}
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
