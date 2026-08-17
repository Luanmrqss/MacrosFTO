import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import {
  DarkTheme,
  NavigationContainer,
  Theme as NavTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { BlurView } from "expo-blur";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { BarChart3, Home, Library, User } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

import { Food, MacrosProvider, useMacros } from "./src/context/MacrosContext";
import { ThemeProvider, useTheme } from "./src/context/ThemeContext";
import { FastingProvider } from "./src/context/FastingContext";
import AddCustomFoodScreen from "./src/screens/AddCustomFoodScreen";
import EditProfileScreen from "./src/screens/EditProfileScreen";
import HomeScreen from "./src/screens/HomeScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import SearchFoodScreen from "./src/screens/SearchFoodScreen";
import StatsScreen from "./src/screens/StatsScreen";
import CustomSplashScreen from "./src/components/CustomSplashScreen";
// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();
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
const Tab = createMaterialTopTabNavigator();

function MainTabs() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const TAB_BAR_HEIGHT = 65;
  const TAB_BAR_BOTTOM = 25;
  const TAB_BAR_HORIZONTAL = 20;

  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      initialRouteName="HomeTab"
      tabBar={({ state, descriptors, navigation }) => {
        return (
          <View
            style={{
              position: "absolute",
              bottom: TAB_BAR_BOTTOM + insets.bottom,
              left: TAB_BAR_HORIZONTAL,
              right: TAB_BAR_HORIZONTAL,
              height: TAB_BAR_HEIGHT,
              borderRadius: 40,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: theme.colors.borderLight || "rgba(255,255,255,0.15)",
              elevation: 10,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 15,
            }}
          >
            <BlurView tint="dark" intensity={80} style={StyleSheet.absoluteFillObject} />
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: theme.colors.surface, opacity: 0.85 }]} />
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
              {state.routes.map((route, index) => {
                const { options } = descriptors[route.key];
                const label = options.tabBarLabel !== undefined ? options.tabBarLabel : route.name;

                const isFocused = state.index === index;
                const color = isFocused ? theme.colors.primary : theme.colors.textMuted;

                const onPress = () => {
                  const event = navigation.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });

                  if (!isFocused && !event.defaultPrevented) {
                    navigation.navigate(route.name);
                  }
                };

                const Icon = options.tabBarIcon;

                return (
                  <TouchableOpacity
                    key={index}
                    accessibilityRole="button"
                    accessibilityState={isFocused ? { selected: true } : {}}
                    accessibilityLabel={options.tabBarAccessibilityLabel}
                    testID={options.tabBarTestID}
                    onPress={onPress}
                    style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
                  >
                    {Icon ? Icon({ color, focused: isFocused } as any) : null}
                    <Text style={{ color, fontSize: 10, marginTop: 4, fontWeight: "600" }}>{label as string}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: "Home",
          tabBarIcon: ({ color }) => <Home size={22} color={color} strokeWidth={2.5} />,
        }}
      />
      <Tab.Screen
        name="Library"
        component={SearchFoodScreen}
        options={{
          tabBarLabel: "Biblioteca",
          tabBarIcon: ({ color }) => <Library size={22} color={color} strokeWidth={2} />,
        }}
        initialParams={{ mealKey: "breakfast", mealName: "Refeição" }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{
          tabBarLabel: "Estatísticas",
          tabBarIcon: ({ color }) => <BarChart3 size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Perfil",
          tabBarIcon: ({ color }) => <User size={22} color={color} strokeWidth={2} />,
        }}
      />
    </Tab.Navigator>
  );
}

function AppContent() {
  const { theme } = useTheme();
  const { isLoading } = useMacros();
  const [isSplashFinished, setIsSplashFinished] = useState(false);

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
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <NavigationContainer theme={AppTheme}>
        <StatusBar style="light" />
        <Stack.Navigator
          screenOptions={{
            animation: "slide_from_right",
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

      {!isSplashFinished && (
        <CustomSplashScreen
          isReady={!isLoading}
          onAnimationComplete={() => setIsSplashFinished(true)}
        />
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MacrosProvider>
          <FastingProvider>
            <AppContent />
          </FastingProvider>
        </MacrosProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

