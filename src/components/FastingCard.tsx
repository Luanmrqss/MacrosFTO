import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Timer, Flame, Sparkles, ChevronRight, Play, CheckCircle2, Zap, Utensils } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useFasting, FASTING_PROTOCOLS } from '../context/FastingContext';

interface FastingCardProps {
  onOpenDetails: () => void;
}

export default function FastingCard({ onOpenDetails }: FastingCardProps) {
  const { theme } = useTheme();
  const {
    activeFast,
    selectedProtocol,
    elapsedSeconds,
    targetSeconds,
    progressPercent,
    currentStage,
    targetEndTime,
    startFast,
  } = useFasting();

  const styles = getStyles(theme);

  const formatHoursMinutes = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes} min`;
  };

  const formatEndTime = (date: Date | null) => {
    if (!date) return '--:--';
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  const activeProtoObj = FASTING_PROTOCOLS.find((p) => p.id === (activeFast?.protocol || selectedProtocol)) || FASTING_PROTOCOLS[1];

  const renderStageIcon = () => {
    switch (currentStage.icon) {
      case 'Flame':
        return <Flame size={14} color={currentStage.color} />;
      case 'Zap':
        return <Zap size={14} color={currentStage.color} />;
      case 'Sparkles':
        return <Sparkles size={14} color={currentStage.color} />;
      case 'Utensils':
        return <Utensils size={14} color={currentStage.color} />;
      default:
        return <Timer size={14} color={currentStage.color} />;
    }
  };

  return (
    <TouchableOpacity
      style={styles.cardContainer}
      activeOpacity={0.85}
      onPress={onOpenDetails}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View style={[styles.iconBox, activeFast && { backgroundColor: `${currentStage.color}20` }]}>
            <Timer size={18} color={activeFast ? currentStage.color : theme.colors.primary} />
          </View>
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.cardTitle}>Jejum Intermitente</Text>
            <Text style={styles.cardSubtitle}>
              Protocolo {activeProtoObj.name} ({activeProtoObj.fastingHours}h)
            </Text>
          </View>
        </View>

        <View style={styles.headerBadgeRow}>
          <View style={styles.protocolChip}>
            <Text style={styles.protocolChipText}>{activeProtoObj.id}</Text>
          </View>
          <ChevronRight size={18} color={theme.colors.textMuted} />
        </View>
      </View>

      {/* Main Content */}
      {activeFast ? (
        <View style={styles.activeSection}>
          {/* Timer and Stage Row */}
          <View style={styles.timerRow}>
            <View>
              <Text style={styles.timeLabel}>TEMPO DECORRIDO</Text>
              <Text style={styles.timeValue}>{formatHoursMinutes(elapsedSeconds)}</Text>
            </View>

            {/* Stage Tag */}
            <View style={[styles.stageTag, { backgroundColor: `${currentStage.color}15`, borderColor: `${currentStage.color}40` }]}>
              {renderStageIcon()}
              <Text style={[styles.stageTagText, { color: currentStage.color }]}>{currentStage.name}</Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarBackground}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(100, progressPercent)}%`, backgroundColor: currentStage.color },
              ]}
            />
          </View>

          {/* Footer Info */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>
              Meta: {activeProtoObj.fastingHours}h • Término às <Text style={{ fontWeight: '700', color: theme.colors.text }}>{formatEndTime(targetEndTime)}</Text>
            </Text>
            <Text style={[styles.percentBadge, { color: currentStage.color }]}>
              {progressPercent.toFixed(0)}%
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.inactiveSection}>
          <Text style={styles.inactiveDescription}>
            Inicie seu jejum para ativar a queima de gordura e o acompanhamento dos estágios metabólicos.
          </Text>

          <TouchableOpacity
            style={styles.startButton}
            activeOpacity={0.8}
            onPress={() => startFast(selectedProtocol)}
          >
            <Play size={16} color="#FFFFFF" fill="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.startButtonText}>Iniciar Jejum ({activeProtoObj.fastingHours}h)</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
    cardContainer: {
      backgroundColor: theme.colors.surface || '#1A1A2A',
      borderRadius: theme.borderRadius?.l || 20,
      padding: theme.spacing?.m || 16,
      marginBottom: theme.spacing?.m || 16,
      borderWidth: 1,
      borderColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: 'rgba(184, 161, 230, 0.15)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.colors.text,
    },
    cardSubtitle: {
      fontSize: 12,
      color: theme.colors.textMuted,
      marginTop: 2,
    },
    headerBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    protocolChip: {
      backgroundColor: theme.colors.surfaceSelected || '#2A2A3D',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    protocolChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.colors.primary,
    },
    activeSection: {
      marginTop: 14,
    },
    timerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    timeLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      letterSpacing: 1,
    },
    timeValue: {
      fontSize: 22,
      fontWeight: '800',
      color: theme.colors.text,
      marginTop: 2,
    },
    stageTag: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 20,
      borderWidth: 1,
      gap: 6,
    },
    stageTagText: {
      fontSize: 11,
      fontWeight: '700',
    },
    progressBarBackground: {
      height: 8,
      backgroundColor: theme.colors.surfaceSelected || '#2A2A3D',
      borderRadius: 4,
      overflow: 'hidden',
      marginBottom: 8,
    },
    progressBarFill: {
      height: '100%',
      borderRadius: 4,
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    footerText: {
      fontSize: 12,
      color: theme.colors.textMuted,
    },
    percentBadge: {
      fontSize: 12,
      fontWeight: '800',
    },
    inactiveSection: {
      marginTop: 12,
    },
    inactiveDescription: {
      fontSize: 12,
      color: theme.colors.textSecondary,
      lineHeight: 18,
      marginBottom: 12,
    },
    startButton: {
      backgroundColor: theme.colors.primary || '#B8A1E6',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      borderRadius: 12,
    },
    startButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
  });
}
