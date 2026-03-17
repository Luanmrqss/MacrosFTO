import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../styles/theme';

export default function StatsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Estatísticas em Breve</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.l,
    fontWeight: '600',
  },
});
