import React from 'react';
import { NavigationContainer, DarkTheme, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MacrosProvider } from './src/context/MacrosContext';
import HomeScreen from './src/screens/HomeScreen';
import SearchFoodScreen from './src/screens/SearchFoodScreen';
import AddCustomFoodScreen from './src/screens/AddCustomFoodScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { theme } from './src/styles/theme';

export type RootStackParamList = {
  Home: undefined;
  Search: { mealName: string; mealKey: string };
  AddCustom: undefined;
  Profile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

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
                fontWeight: '700',
                fontSize: 17,
              },
              headerShadowVisible: false,
            }}
          >
            <Stack.Screen
              name="Home"
              component={HomeScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Search"
              component={SearchFoodScreen}
              options={({ route }) => ({
                title: `Adicionar a ${route.params?.mealName}`,
                headerBackTitle: 'Voltar',
              })}
            />
            <Stack.Screen
              name="AddCustom"
              component={AddCustomFoodScreen}
              options={{
                title: 'Criar Alimento',
                headerBackTitle: 'Voltar',
              }}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
              options={{
                title: 'Meu Perfil',
                headerBackTitle: 'Voltar',
                headerShown: false,
              }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </MacrosProvider>
    </SafeAreaProvider>
  );
}
