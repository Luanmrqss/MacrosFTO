import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

interface FastingRingProps {
  elapsedSeconds: number;
  targetSeconds: number;
  progressPercent: number;
  protocolName: string;
  stageColor?: string;
  size?: number;
}

export default function FastingRing({
  elapsedSeconds,
  targetSeconds,
  progressPercent,
  protocolName,
  stageColor,
  size = 220,
}: FastingRingProps) {
  const { theme } = useTheme();
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(progressPercent / 100, 1));
  const strokeDashoffset = circumference * (1 - progress);
  const center = size / 2;

  // Formatação em HH:MM:SS
  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = Math.floor(secs % 60);

    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  };

  const gradientStart = stageColor || theme.colors.primary;
  const gradientEnd = stageColor ? stageColor : theme.colors.accent || '#8B5CF6';

  const styles = getStyles(theme);

  return (
    <View style={styles.wrapper}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <LinearGradient id="fastingRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={gradientStart} stopOpacity="1" />
            <Stop offset="100%" stopColor={gradientEnd} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <G rotation={-90} origin={`${center}, ${center}`}>
          {/* Background Track */}
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.colors.surfaceSelected || '#1E1E30'}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* Active Progress */}
          {progress > 0 && (
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke="url(#fastingRingGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={strokeDashoffset}
            />
          )}
        </G>
      </Svg>

      {/* Center Label */}
      <View style={[styles.centerText, { width: size, height: size }]}>
        <Text style={styles.protocolBadge}>{protocolName.toUpperCase()}</Text>
        <Text style={styles.timerText}>{formatTime(elapsedSeconds)}</Text>
        <Text style={styles.percentText}>{progressPercent.toFixed(0)}% concluído</Text>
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
    protocolBadge: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.colors.primary,
      letterSpacing: 1.5,
      marginBottom: 4,
    },
    timerText: {
      fontSize: 32,
      fontWeight: '800',
      color: theme.colors.text,
      letterSpacing: 0.5,
      fontVariant: ['tabular-nums'],
    },
    percentText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.colors.textSecondary,
      marginTop: 4,
    },
  });
}
