import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  NavigationContainer,
  Theme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { BarChart3, Home, Library, Plus, User } from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { MacrosProvider, Food } from "./src/context/MacrosContext";
import AddCustomFoodScreen from "./src/screens/AddCustomFoodScreen";
import EditProfileScreen from "./src/screens/EditProfileScreen";
import HomeScreen from "./src/screens/HomeScreen";
import LibraryScreen from "./src/screens/LibraryScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import SearchFoodScreen from "./src/screens/SearchFoodScreen";
import StatsScreen from "./src/screens/StatsScreen";
import { theme } from "./src/styles/theme";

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
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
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

      {/* Botão Central de Adicionar */}
      <Tab.Screen
        name="PlusButton"
        component={HomeScreen} // Apenas placeholder, o listener vai abrir a Busca
        options={({ navigation }) => ({
          tabBarLabel: "",
          tabBarIcon: () => (
            <View style={styles.fabContainer}>
              <View style={styles.fab}>
                <Plus size={28} color="#fff" strokeWidth={2.5} />
              </View>
            </View>
          ),
        })}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate("Search", {
              mealKey: "breakfast",
              mealName: "Refeição",
            });
          },
        })}
      />

      <Tab.Screen
        name="Library"
        component={LibraryScreen}
        options={{
          tabBarLabel: "Biblioteca",
          tabBarIcon: ({ color, size }) => (
            <Library size={size} color={color} strokeWidth={2} />
          ),
        }}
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

export default function App() {
  const AppTheme: Theme = {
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
    <SafeAreaProvider>
      <MacrosProvider>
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
      </MacrosProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fabContainer: {
    position: "absolute",
    bottom: 12,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  fab: {
    position: "absolute",
    alignSelf: "center",

    width: 60,
    height: 60,
    borderRadius: 30,

    bottom: -20,

    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",

    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
