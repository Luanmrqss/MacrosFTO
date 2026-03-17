import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../styles/theme';

interface ProgressBarProps {
  label: string;
  current: number;
  target: number;
  color: string;
  unit?: string;
}

export default function ProgressBar({ label, current, target, color, unit = 'g' }: ProgressBarProps) {
  const percentage = Math.min((current / target) * 100, 100) || 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.values}>
          {current}{unit} <Text style={styles.target}>/ {target}{unit}</Text>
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
    marginVertical: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  label: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  values: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  target: {
    fontWeight: '400',
    color: theme.colors.textMuted,
  },
  track: {
    height: 5,
    backgroundColor: theme.colors.surfaceSelected,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
