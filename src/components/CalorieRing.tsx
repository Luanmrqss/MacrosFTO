import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

interface CalorieRingProps {
  consumed: number;
  target: number;
  size?: number;
}

export default function CalorieRing({ consumed, target, size = 180 }: CalorieRingProps) {
  const { theme } = useTheme();
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTarget = target > 0 ? target : 1;
  const progress = Math.max(0, Math.min(consumed / safeTarget, 1));
  const strokeDashoffset = circumference * (1 - progress);
  const remaining = safeTarget - consumed;
  const isExceeded = remaining < 0;
  const center = size / 2;

  const styles = getStyles(theme);

  return (
    <View style={styles.wrapper}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <LinearGradient id="calorieGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={theme.colors.gradientStart} stopOpacity="1" />
            <Stop offset="100%" stopColor={theme.colors.gradientEnd} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <G rotation={-90} origin={`${center}, ${center}`}>
          {/* Track */}
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.colors.surfaceSelected}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Progress */}
          {progress > 0 && (
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke="url(#calorieGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={strokeDashoffset}
            />
          )}
        </G>
      </Svg>

      {/* Center Text */}
      <View style={[styles.centerText, { width: size, height: size }]}>
        <Text style={[styles.remainingNumber, isExceeded && { color: theme.colors.error }]}>
          {remaining.toLocaleString('pt-BR')}
        </Text>
        <Text style={styles.remainingLabel}>RESTANTE</Text>
        <View style={styles.divider} />
        <Text style={styles.goalText}>Meta: {safeTarget.toLocaleString('pt-BR')} kcal</Text>
      </View>
    </View>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
  wrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  centerText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remainingNumber: {
    fontSize: 36,
    fontWeight: '800',
    color: theme.colors.text,
    letterSpacing: -1,
  },
  remainingLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textSecondary,
    letterSpacing: 2,
    marginTop: 2,
  },
  divider: {
    width: 30,
    height: 1,
    backgroundColor: theme.colors.borderLight,
    marginVertical: 6,
  },
  goalText: {
    fontSize: 11,
    color: theme.colors.textMuted,
  },
});
}
