import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import {
  X,
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Flame,
  Zap,
  Sparkles,
  Utensils,
  TrendingDown,
  Calendar,
  ChevronRight,
  Edit3,
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import {
  useFasting,
  FASTING_PROTOCOLS,
  FASTING_STAGES,
  FastingProtocolOption,
} from '../context/FastingContext';
import FastingRing from './FastingRing';
import CustomAlert, { AlertType } from './CustomAlert';

interface FastingDetailModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function FastingDetailModal({ visible, onClose }: FastingDetailModalProps) {
  const { theme } = useTheme();
  const {
    activeFast,
    history,
    selectedProtocol,
    elapsedSeconds,
    targetSeconds,
    progressPercent,
    currentStage,
    targetEndTime,
    startFast,
    finishFast,
    cancelFast,
    updateStartTime,
    changeProtocol,
  } = useFasting();

  const [activeTab, setActiveTab] = useState<'timer' | 'stages' | 'history'>('timer');
  const [showEditTimeOptions, setShowEditTimeOptions] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: AlertType;
    buttons?: { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }[];
  }>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const styles = getStyles(theme);

  const formatHoursMinutes = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const formatFullDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return isoStr;
    }
  };

  const activeProtoObj =
    FASTING_PROTOCOLS.find((p) => p.id === (activeFast?.protocol || selectedProtocol)) ||
    FASTING_PROTOCOLS[1];

  const handleFinishPress = () => {
    setAlertConfig({
      visible: true,
      title: 'Finalizar Jejum',
      message: 'Parabéns pela dedicação! Deseja concluir seu jejum e registrar no histórico?',
      type: 'success',
      buttons: [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Concluir Jejum',
          onPress: async () => {
            await finishFast();
          },
        },
      ],
    });
  };

  const handleCancelPress = () => {
    setAlertConfig({
      visible: true,
      title: 'Cancelar Jejum',
      message: 'Tem certeza de que deseja interromper o cronômetro sem concluir?',
      type: 'warning',
      buttons: [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Sim, Cancelar',
          style: 'destructive',
          onPress: async () => {
            await cancelFast();
          },
        },
      ],
    });
  };

  const handleAdjustStartTime = (hoursAgo: number) => {
    const newStart = new Date(Date.now() - hoursAgo * 3600 * 1000).toISOString();
    updateStartTime(newStart);
    setShowEditTimeOptions(false);
  };

  const renderStageIcon = (iconName: string, color: string, size = 18) => {
    switch (iconName) {
      case 'Flame':
        return <Flame size={size} color={color} />;
      case 'Zap':
        return <Zap size={size} color={color} />;
      case 'Sparkles':
        return <Sparkles size={size} color={color} />;
      case 'Utensils':
        return <Utensils size={size} color={color} />;
      case 'TrendingDown':
        return <TrendingDown size={size} color={color} />;
      default:
        return <Clock size={size} color={color} />;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.headerContainer}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <X size={20} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Jejum Intermitente</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'timer' && styles.tabItemActive]}
            onPress={() => setActiveTab('timer')}
          >
            <Text style={[styles.tabText, activeTab === 'timer' && styles.tabTextActive]}>
              Cronômetro
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'stages' && styles.tabItemActive]}
            onPress={() => setActiveTab('stages')}
          >
            <Text style={[styles.tabText, activeTab === 'stages' && styles.tabTextActive]}>
              Fases Metabólicas
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'history' && styles.tabItemActive]}
            onPress={() => setActiveTab('history')}
          >
            <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
              Histórico
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.contentContainer} showsVerticalScrollIndicator={false}>
          {activeTab === 'timer' && (
            <View style={{ paddingBottom: 40 }}>
              {/* Ring / Timer section */}
              <View style={styles.ringSection}>
                <FastingRing
                  elapsedSeconds={elapsedSeconds}
                  targetSeconds={targetSeconds}
                  progressPercent={progressPercent}
                  protocolName={activeProtoObj.name}
                  stageColor={currentStage.color}
                  size={230}
                />
              </View>

              {activeFast ? (
                <>
                  {/* Current Stage Highlight */}
                  <View style={[styles.stageCard, { borderColor: `${currentStage.color}50` }]}>
                    <View style={styles.stageCardHeader}>
                      <View style={[styles.stageIconBox, { backgroundColor: `${currentStage.color}20` }]}>
                        {renderStageIcon(currentStage.icon, currentStage.color, 20)}
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.stageTitleTag}>FASE ATUAL</Text>
                        <Text style={[styles.stageTitleText, { color: currentStage.color }]}>
                          {currentStage.name}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.stageDescription}>{currentStage.description}</Text>
                  </View>

                  {/* Summary Grid */}
                  <View style={styles.gridRow}>
                    <View style={styles.gridCard}>
                      <Text style={styles.gridLabel}>INÍCIO</Text>
                      <Text style={styles.gridValue}>
                        {activeFast.startTime ? new Date(activeFast.startTime).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                      </Text>
                    </View>

                    <View style={styles.gridCard}>
                      <Text style={styles.gridLabel}>PREVISTO PARA TÉRMINO</Text>
                      <Text style={styles.gridValue}>
                        {targetEndTime ? targetEndTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                      </Text>
                    </View>
                  </View>

                  {/* Edit Start Time Options Toggle */}
                  {showEditTimeOptions ? (
                    <View style={styles.editTimeBox}>
                      <Text style={styles.editTimeTitle}>Começou seu jejum mais cedo?</Text>
                      <View style={styles.presetButtonsRow}>
                        <TouchableOpacity style={styles.presetBtn} onPress={() => handleAdjustStartTime(1)}>
                          <Text style={styles.presetBtnText}>-1 hora</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.presetBtn} onPress={() => handleAdjustStartTime(2)}>
                          <Text style={styles.presetBtnText}>-2 horas</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.presetBtn} onPress={() => handleAdjustStartTime(4)}>
                          <Text style={styles.presetBtnText}>-4 horas</Text>
                        </TouchableOpacity>
                      </View>
                      <TouchableOpacity style={styles.cancelEditBtn} onPress={() => setShowEditTimeOptions(false)}>
                        <Text style={styles.cancelEditBtnText}>Fechar</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={styles.adjustTimeButton}
                      onPress={() => setShowEditTimeOptions(true)}
                    >
                      <Edit3 size={16} color={theme.colors.primary} />
                      <Text style={styles.adjustTimeButtonText}>Ajustar Horário de Início</Text>
                    </TouchableOpacity>
                  )}

                  {/* Action Buttons */}
                  <View style={styles.actionsContainer}>
                    <TouchableOpacity style={styles.finishBtn} onPress={handleFinishPress}>
                      <CheckCircle2 size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                      <Text style={styles.finishBtnText}>Concluir Jejum</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelPress}>
                      <XCircle size={18} color={theme.colors.error || '#EF4444'} style={{ marginRight: 8 }} />
                      <Text style={styles.cancelBtnText}>Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  {/* Select Protocol list */}
                  <Text style={styles.sectionTitle}>Escolha o Protocolo de Jejum</Text>
                  {FASTING_PROTOCOLS.map((protocol) => {
                    const isSelected = selectedProtocol === protocol.id;
                    return (
                      <TouchableOpacity
                        key={protocol.id}
                        style={[styles.protocolCard, isSelected && styles.protocolCardSelected]}
                        onPress={() => changeProtocol(protocol.id)}
                      >
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={styles.protocolName}>{protocol.name}</Text>
                            {isSelected && (
                              <View style={styles.selectedBadge}>
                                <Text style={styles.selectedBadgeText}>SELECIONADO</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.protocolDesc}>{protocol.description}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  <TouchableOpacity
                    style={styles.startLargeBtn}
                    onPress={() => startFast(selectedProtocol)}
                  >
                    <Play size={18} color="#FFFFFF" fill="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.startLargeBtnText}>Iniciar Jejum Agora ({activeProtoObj.name})</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {activeTab === 'stages' && (
            <View style={{ paddingBottom: 40 }}>
              <Text style={styles.sectionTitle}>Linha do Tempo das Fases Metabólicas</Text>
              <Text style={styles.sectionSub}>
                Veja como o seu corpo reage ao longo das horas de jejum intermitente:
              </Text>

              {FASTING_STAGES.map((stage, idx) => {
                const isCurrent = activeFast && currentStage.name === stage.name;

                return (
                  <View
                    key={idx}
                    style={[styles.stageTimelineCard, isCurrent && { borderColor: stage.color, borderWidth: 1.5 }]}
                  >
                    <View style={styles.stageHeaderRow}>
                      <View style={[styles.stageIconCircle, { backgroundColor: `${stage.color}25` }]}>
                        {renderStageIcon(stage.icon, stage.color, 20)}
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Text style={[styles.stageName, { color: stage.color }]}>{stage.name}</Text>
                          <Text style={styles.stageHoursLabel}>
                            {stage.maxHours === 999 ? `${stage.minHours}h+` : `${stage.minHours}h - ${stage.maxHours}h`}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <Text style={styles.stageTimelineDesc}>{stage.description}</Text>

                    {isCurrent && (
                      <View style={[styles.currentIndicator, { backgroundColor: `${stage.color}20` }]}>
                        <Zap size={14} color={stage.color} style={{ marginRight: 6 }} />
                        <Text style={[styles.currentIndicatorText, { color: stage.color }]}>
                          FASE ATUAL DO SEU JEJUM
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {activeTab === 'history' && (
            <View style={{ paddingBottom: 40 }}>
              <Text style={styles.sectionTitle}>Seu Histórico de Jejum</Text>

              {history.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Calendar size={40} color={theme.colors.textMuted} />
                  <Text style={styles.emptyTitle}>Nenhum jejum concluído ainda</Text>
                  <Text style={styles.emptyText}>
                    Inicie seu primeiro jejum hoje e acompanhe todas as suas conquistas aqui!
                  </Text>
                </View>
              ) : (
                history.map((item) => (
                  <View key={item.id} style={styles.historyCard}>
                    <View style={styles.historyHeader}>
                      <View style={styles.historyProtocolChip}>
                        <Text style={styles.historyProtocolText}>{item.protocol}</Text>
                      </View>
                      <Text style={styles.historyDateText}>{formatFullDate(item.startTime)}</Text>
                    </View>

                    <View style={styles.historyBody}>
                      <View>
                        <Text style={styles.historyLabel}>DURAÇÃO ALCANÇADA</Text>
                        <Text style={styles.historyValue}>
                          {item.endTime
                            ? formatHoursMinutes(
                                Math.max(
                                  0,
                                  Math.floor((new Date(item.endTime).getTime() - new Date(item.startTime).getTime()) / 1000)
                                )
                              )
                            : `${item.targetHours}h`}
                        </Text>
                      </View>

                      <View style={styles.completedTag}>
                        <CheckCircle2 size={14} color="#10B981" style={{ marginRight: 4 }} />
                        <Text style={styles.completedTagText}>Concluído</Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <CustomAlert
        visible={alertConfig.visible}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        buttons={alertConfig.buttons}
        onClose={() => setAlertConfig((prev) => ({ ...prev, visible: false }))}
      />
    </Modal>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background || '#12121E',
    },
    headerContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.colors.surface || '#1A1A2A',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.colors.text,
    },
    tabBar: {
      flexDirection: 'row',
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
      backgroundColor: theme.colors.surface || '#1A1A2A',
    },
    tabItem: {
      flex: 1,
      paddingVertical: 12,
      alignItems: 'center',
    },
    tabItemActive: {
      borderBottomWidth: 2,
      borderBottomColor: theme.colors.primary || '#B8A1E6',
    },
    tabText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textMuted,
    },
    tabTextActive: {
      color: theme.colors.primary || '#B8A1E6',
      fontWeight: '700',
    },
    contentContainer: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 16,
    },
    ringSection: {
      alignItems: 'center',
      marginVertical: 10,
    },
    stageCard: {
      backgroundColor: theme.colors.surface || '#1A1A2A',
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      marginBottom: 16,
    },
    stageCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    stageIconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stageTitleTag: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      letterSpacing: 1,
    },
    stageTitleText: {
      fontSize: 16,
      fontWeight: '800',
      marginTop: 2,
    },
    stageDescription: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      lineHeight: 19,
    },
    gridRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 16,
    },
    gridCard: {
      flex: 1,
      backgroundColor: theme.colors.surface || '#1A1A2A',
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
    },
    gridLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      letterSpacing: 0.8,
    },
    gridValue: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.text,
      marginTop: 4,
    },
    adjustTimeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: theme.colors.surfaceSelected || '#2A2A3D',
      marginBottom: 16,
      gap: 8,
    },
    adjustTimeButtonText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.primary,
    },
    editTimeBox: {
      backgroundColor: theme.colors.surface || '#1A1A2A',
      borderRadius: 14,
      padding: 14,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: theme.colors.primary,
    },
    editTimeTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.colors.text,
      marginBottom: 10,
      textAlign: 'center',
    },
    presetButtonsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 10,
    },
    presetBtn: {
      flex: 1,
      backgroundColor: theme.colors.surfaceSelected || '#2A2A3D',
      paddingVertical: 8,
      borderRadius: 8,
      alignItems: 'center',
    },
    presetBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.text,
    },
    cancelEditBtn: {
      alignItems: 'center',
      paddingVertical: 6,
    },
    cancelEditBtnText: {
      fontSize: 12,
      color: theme.colors.textMuted,
    },
    actionsContainer: {
      gap: 10,
    },
    finishBtn: {
      backgroundColor: '#10B981',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      borderRadius: 14,
    },
    finishBtnText: {
      fontSize: 15,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    cancelBtn: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: theme.colors.error || '#EF4444',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      borderRadius: 14,
    },
    cancelBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.colors.error || '#EF4444',
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: theme.colors.text,
      marginBottom: 8,
    },
    sectionSub: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginBottom: 16,
    },
    protocolCard: {
      backgroundColor: theme.colors.surface || '#1A1A2A',
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
      marginBottom: 10,
    },
    protocolCardSelected: {
      borderColor: theme.colors.primary || '#B8A1E6',
      backgroundColor: 'rgba(184, 161, 230, 0.08)',
    },
    protocolName: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.colors.text,
    },
    selectedBadge: {
      backgroundColor: theme.colors.primary,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      marginLeft: 10,
    },
    selectedBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    protocolDesc: {
      fontSize: 12,
      color: theme.colors.textSecondary,
      marginTop: 4,
    },
    startLargeBtn: {
      backgroundColor: theme.colors.primary || '#B8A1E6',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 16,
      borderRadius: 16,
      marginTop: 10,
    },
    startLargeBtnText: {
      fontSize: 16,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    stageTimelineCard: {
      backgroundColor: theme.colors.surface || '#1A1A2A',
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
    },
    stageHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    stageIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stageName: {
      fontSize: 15,
      fontWeight: '800',
    },
    stageHoursLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textMuted,
    },
    stageTimelineDesc: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      lineHeight: 19,
    },
    currentIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 8,
      marginTop: 12,
    },
    currentIndicatorText: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 50,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.text,
      marginTop: 12,
    },
    emptyText: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      maxWidth: 250,
      marginTop: 6,
    },
    historyCard: {
      backgroundColor: theme.colors.surface || '#1A1A2A',
      borderRadius: 14,
      padding: 14,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.colors.borderLight || 'rgba(255,255,255,0.08)',
    },
    historyHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    historyProtocolChip: {
      backgroundColor: theme.colors.surfaceSelected || '#2A2A3D',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    historyProtocolText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.colors.primary,
    },
    historyDateText: {
      fontSize: 12,
      color: theme.colors.textMuted,
    },
    historyBody: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    historyLabel: {
      fontSize: 9,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      letterSpacing: 0.8,
    },
    historyValue: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.colors.text,
      marginTop: 2,
    },
    completedTag: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    completedTagText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#10B981',
    },
  });
}
