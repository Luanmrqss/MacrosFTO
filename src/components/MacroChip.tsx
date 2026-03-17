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
  const percentage = Math.min((current / target) * 100, 100) || 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        <Text style={[styles.values, { color }]}>
          {current}<Text style={styles.target}>/{target}{unit}</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percentage}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 5,
  },
  label: {
    fontSize: 9,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    letterSpacing: 0.8,
  },
  values: {
    fontSize: 13,
    fontWeight: '700',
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
