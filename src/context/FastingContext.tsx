import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { FastingService, FastingLog } from '../database/services/FastingService';

export interface FastingProtocolOption {
  id: string;
  name: string;
  fastingHours: number;
  eatingHours: number;
  description: string;
}

export const FASTING_PROTOCOLS: FastingProtocolOption[] = [
  { id: '14:10', name: '14 : 10', fastingHours: 14, eatingHours: 10, description: 'Iniciante - 14h de jejum e 10h para refeições' },
  { id: '16:8', name: '16 : 8', fastingHours: 16, eatingHours: 8, description: 'Popular / Leangains - 16h de jejum e 8h para refeições' },
  { id: '18:6', name: '18 : 6', fastingHours: 18, eatingHours: 6, description: 'Intermediário - 18h de jejum e 6h para refeições' },
  { id: '20:4', name: '20 : 4', fastingHours: 20, eatingHours: 4, description: 'Avançado / Warrior - 20h de jejum e 4h para refeições' },
  { id: '24h', name: '24 horas', fastingHours: 24, eatingHours: 0, description: 'Jejum de 1 dia inteiro' },
];

export interface FastingStage {
  name: string;
  icon: string;
  color: string;
  minHours: number;
  maxHours: number;
  description: string;
}

export const FASTING_STAGES: FastingStage[] = [
  {
    name: 'Digestão & Absorção',
    icon: 'Utensils',
    color: '#3B82F6', // Blue
    minHours: 0,
    maxHours: 4,
    description: 'O corpo está processando a última refeição e usando os carboidratos/glicose como combustível principal.',
  },
  {
    name: 'Queda de Insulina',
    icon: 'TrendingDown',
    color: '#8B5CF6', // Purple
    minHours: 4,
    maxHours: 8,
    description: 'Os níveis de glicose no sangue diminuem e os níveis de insulina caem, sinalizando o início do uso de gordura.',
  },
  {
    name: 'Queima de Gordura',
    icon: 'Flame',
    color: '#EC4899', // Pink
    minHours: 8,
    maxHours: 12,
    description: 'O estoque de glicogênio no fígado diminui e o corpo passa a queimar gordura como fonte de energia.',
  },
  {
    name: 'Cetose Inicial',
    icon: 'Zap',
    color: '#F59E0B', // Amber
    minHours: 12,
    maxHours: 18,
    description: 'Começa a produção de corpos cetônicos. Clareza mental aprimorada e queima profunda de tecido adiposo.',
  },
  {
    name: 'Autofagia Cell',
    icon: 'Sparkles',
    color: '#10B981', // Emerald
    minHours: 18,
    maxHours: 999,
    description: 'O corpo ativa a reciclagem celular, eliminando componentes velhos e promovendo rejuvenescimento.',
  },
];

interface FastingContextData {
  isFastingEnabled: boolean;
  activeFast: FastingLog | null;
  history: FastingLog[];
  selectedProtocol: string;
  elapsedSeconds: number;
  targetSeconds: number;
  remainingSeconds: number;
  progressPercent: number;
  currentStage: FastingStage;
  targetEndTime: Date | null;
  toggleFastingEnabled: (enabled: boolean) => Promise<void>;
  startFast: (protocolId: string, customHours?: number, startTimeIso?: string) => Promise<void>;
  finishFast: (notes?: string) => Promise<void>;
  cancelFast: () => Promise<void>;
  updateStartTime: (newStartTimeIso: string) => Promise<void>;
  changeProtocol: (protocolId: string, customHours?: number) => Promise<void>;
  refreshFastingData: () => Promise<void>;
}

const FastingContext = createContext<FastingContextData>({} as FastingContextData);

export const FastingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isFastingEnabled, setIsFastingEnabledState] = useState<boolean>(false);
  const [activeFast, setActiveFast] = useState<FastingLog | null>(null);
  const [history, setHistory] = useState<FastingLog[]>([]);
  const [selectedProtocol, setSelectedProtocolState] = useState<string>('16:8');
  const [now, setNow] = useState<Date>(new Date());

  const refreshFastingData = useCallback(async () => {
    try {
      const enabled = await FastingService.isFastingEnabled();
      setIsFastingEnabledState(enabled);

      const defaultProto = await FastingService.getDefaultProtocol();
      setSelectedProtocolState(defaultProto);

      const active = await FastingService.getActiveFast();
      setActiveFast(active);

      const hist = await FastingService.getFastingHistory(15);
      setHistory(hist);
    } catch (e) {
      console.error('Erro ao carregar dados de jejum:', e);
    }
  }, []);

  useEffect(() => {
    refreshFastingData();
  }, [refreshFastingData]);

  // Cronômetro atualizando a cada 1 segundo quando houver jejum ativo
  useEffect(() => {
    if (!activeFast) return;
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, [activeFast]);

  // Cálculos do timer
  let elapsedSeconds = 0;
  let targetSeconds = 16 * 3600;
  let remainingSeconds = 0;
  let progressPercent = 0;
  let targetEndTime: Date | null = null;
  let elapsedHours = 0;

  if (activeFast) {
    const startMs = new Date(activeFast.startTime).getTime();
    const currentMs = now.getTime();
    elapsedSeconds = Math.max(0, Math.floor((currentMs - startMs) / 1000));
    targetSeconds = activeFast.targetHours * 3600;
    remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);
    progressPercent = targetSeconds > 0 ? Math.min(100, (elapsedSeconds / targetSeconds) * 100) : 0;
    targetEndTime = new Date(startMs + targetSeconds * 1000);
    elapsedHours = elapsedSeconds / 3600;
  }

  // Descobrir o estágio metabólico atual
  const currentStage = FASTING_STAGES.find(
    (stage) => elapsedHours >= stage.minHours && elapsedHours < stage.maxHours
  ) || FASTING_STAGES[0];

  const toggleFastingEnabled = async (enabled: boolean) => {
    await FastingService.setFastingEnabled(enabled);
    setIsFastingEnabledState(enabled);
  };

  const startFast = async (protocolId: string, customHours?: number, startTimeIso?: string) => {
    let targetH = 16;
    if (customHours && customHours > 0) {
      targetH = customHours;
    } else {
      const found = FASTING_PROTOCOLS.find((p) => p.id === protocolId);
      if (found) targetH = found.fastingHours;
    }

    const created = await FastingService.startFast(protocolId, targetH, startTimeIso);
    await FastingService.setDefaultProtocol(protocolId);
    setSelectedProtocolState(protocolId);
    setActiveFast(created);
    setNow(new Date());
  };

  const finishFast = async (notes?: string) => {
    if (!activeFast) return;
    await FastingService.finishFast(activeFast.id, new Date().toISOString(), notes);
    await refreshFastingData();
  };

  const cancelFast = async () => {
    if (!activeFast) return;
    await FastingService.cancelFast(activeFast.id);
    await refreshFastingData();
  };

  const updateStartTime = async (newStartTimeIso: string) => {
    if (!activeFast) return;
    await FastingService.updateFastStartTime(activeFast.id, newStartTimeIso);
    setActiveFast((prev) => (prev ? { ...prev, startTime: newStartTimeIso } : null));
    setNow(new Date());
  };

  const changeProtocol = async (protocolId: string, customHours?: number) => {
    let targetH = 16;
    if (customHours && customHours > 0) {
      targetH = customHours;
    } else {
      const found = FASTING_PROTOCOLS.find((p) => p.id === protocolId);
      if (found) targetH = found.fastingHours;
    }

    if (activeFast) {
      await FastingService.updateFastProtocol(activeFast.id, protocolId, targetH);
      setActiveFast((prev) => (prev ? { ...prev, protocol: protocolId, targetHours: targetH } : null));
    }

    await FastingService.setDefaultProtocol(protocolId);
    setSelectedProtocolState(protocolId);
  };

  return (
    <FastingContext.Provider
      value={{
        isFastingEnabled,
        activeFast,
        history,
        selectedProtocol,
        elapsedSeconds,
        targetSeconds,
        remainingSeconds,
        progressPercent,
        currentStage,
        targetEndTime,
        toggleFastingEnabled,
        startFast,
        finishFast,
        cancelFast,
        updateStartTime,
        changeProtocol,
        refreshFastingData,
      }}
    >
      {children}
    </FastingContext.Provider>
  );
};

export const useFasting = () => useContext(FastingContext);
