import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../styles/theme';

interface MacroChipProps {
  label: string;
  current: number;
  target: number;
  color: string;
  unit?: string;
}

export default function MacroChip({ label, current, target, color, unit = 'g' }: MacroChipProps) {
  const rawPercentage = (current / target) * 100 || 0;
  const percentage = Math.min(rawPercentage, 100);
  const isNearLimit = rawPercentage >= 95;
  const displayColor = isNearLimit ? theme.colors.error : color;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        <Text style={[styles.values, { color: displayColor }]}>
          {current}<Text style={styles.target}>/{target}{unit}</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percentage}%`, backgroundColor: displayColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 2,
  },
  header: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  label: {
    fontSize: 8,
    fontWeight: '800',
    color: theme.colors.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  values: {
    fontSize: 12,
    fontWeight: '800',
  },
  target: {
    fontSize: 10,
    fontWeight: '400',
    color: theme.colors.textMuted,
  },
  track: {
    height: 4,
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
