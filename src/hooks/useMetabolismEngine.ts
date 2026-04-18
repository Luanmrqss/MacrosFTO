// ─────────────────────────────────────────────────────────────────────────────
// useMetabolismEngine.ts
// Reactive hook that wires the pure metabolismService to AsyncStorage state.
// Manages the full snooze state machine and exposes ready-to-use flags for UI.
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MetabolismAnalysis,
  WeightPoint,
  analyzeMetabolism,
} from "../services/metabolismService";
import { getLocalDateString } from "../utils/dateUtils";

// ─── Storage keys ─────────────────────────────────────────────────────────────
const KEY_ENABLED = "metabolism_enabled";
const KEY_SNOOZE_UNTIL = "metabolism_snooze_until";
const KEY_SNOOZE_STAGE = "metabolism_snooze_stage";
const KEY_CYCLE_COUNT = "metabolism_cycle_count";
const KEY_LAST_ADJUSTED = "metabolism_last_adjusted";
const KEY_WEIGHT_HISTORY = "weight_history";

// Snooze state machine:
// null         → no active snooze
// 'waiting'    → user clicked "Agora não", counting down 5 days
// 'checkin'    → 5 days elapsed, waiting for a new weight entry before recalc
type SnoozeStage = "waiting" | "checkin" | null;

export const MAX_ADJUSTMENT_CYCLES = 3;
export const ADJUSTMENT_KCAL = 150;
export const SNOOZE_DAYS = 5;

// ─── Hook return type ─────────────────────────────────────────────────────────
export interface MetabolismEngineState {
  isLoading: boolean;
  enabled: boolean;
  weightHistory: WeightPoint[];
  analysis: MetabolismAnalysis | null;
  cycleCount: number;
  lastAdjustedDate: string | null;
  snoozeStage: SnoozeStage;
  snoozeUntil: string | null;
  /** Show the plateau-adjustment confirmation modal */
  shouldShowModal: boolean;
  /** Show the "time to weigh in!" post-snooze banner */
  shouldShowCheckinBanner: boolean;
  setEnabled: (v: boolean) => Promise<void>;
  addWeightEntry: (date: string, weightKg: number) => Promise<WeightPoint[]>;
  applyAdjustment: (
    currentTarget: number,
    applyFn: (newCalories: number) => Promise<void>
  ) => Promise<void>;
  snoozeAdjustment: () => Promise<void>;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useMetabolismEngine(
  dailyCalories: Record<string, number>,
  currentTargetCalories: number
): MetabolismEngineState {
  const [isLoading, setIsLoading] = useState(true);
  const [enabled, setEnabledState] = useState(false);
  const [weightHistory, setWeightHistory] = useState<WeightPoint[]>([]);
  const [cycleCount, setCycleCount] = useState(0);
  const [lastAdjustedDate, setLastAdjustedDate] = useState<string | null>(null);
  const [snoozeUntil, setSnoozeUntil] = useState<string | null>(null);
  const [snoozeStage, setSnoozeStage] = useState<SnoozeStage>(null);

  // ── Load from storage ──────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [en, hist, snoozeUntilStr, stageStr, cycStr, lastAdj] =
          await Promise.all([
            AsyncStorage.getItem(KEY_ENABLED),
            AsyncStorage.getItem(KEY_WEIGHT_HISTORY),
            AsyncStorage.getItem(KEY_SNOOZE_UNTIL),
            AsyncStorage.getItem(KEY_SNOOZE_STAGE),
            AsyncStorage.getItem(KEY_CYCLE_COUNT),
            AsyncStorage.getItem(KEY_LAST_ADJUSTED),
          ]);

        setEnabledState(en === "true");
        setWeightHistory(hist ? JSON.parse(hist) : []);
        setSnoozeUntil(snoozeUntilStr);
        setSnoozeStage((stageStr as SnoozeStage) ?? null);
        setCycleCount(cycStr ? parseInt(cycStr, 10) : 0);
        setLastAdjustedDate(lastAdj);
      } catch (e) {
        console.error("[MetabolismEngine] load error", e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  // ── Derived: snooze expired? ────────────────────────────────────────────────
  const snoozeExpired = useMemo(() => {
    if (!snoozeUntil) return false;
    return getLocalDateString() >= snoozeUntil;
  }, [snoozeUntil]);

  // Transition 'waiting' → 'checkin' when timer expires
  useEffect(() => {
    if (snoozeStage === "waiting" && snoozeExpired) {
      setSnoozeStage("checkin");
      AsyncStorage.setItem(KEY_SNOOZE_STAGE, "checkin").catch(() => {});
    }
  }, [snoozeStage, snoozeExpired]);

  // ── EMA analysis (memo — recomputed when inputs change) ────────────────────
  const analysis = useMemo<MetabolismAnalysis | null>(() => {
    if (!enabled || weightHistory.length === 0) return null;
    return analyzeMetabolism(weightHistory, dailyCalories, currentTargetCalories);
  }, [enabled, weightHistory, dailyCalories, currentTargetCalories]);

  // ── UI flags ───────────────────────────────────────────────────────────────
  const shouldShowCheckinBanner = snoozeStage === "checkin";

  const shouldShowModal =
    enabled &&
    !!analysis?.isEligible &&
    !!analysis?.plateauDetected &&
    cycleCount < MAX_ADJUSTMENT_CYCLES &&
    snoozeStage === null; // no active snooze

  // ── Actions ────────────────────────────────────────────────────────────────

  const setEnabled = useCallback(async (v: boolean) => {
    setEnabledState(v);
    await AsyncStorage.setItem(KEY_ENABLED, v ? "true" : "false");
  }, []);

  /**
   * Persist a new weight measurement.
   * - Merges with existing history (one entry per date - latest wins)
   * - Caps at 90 entries to bound storage
   * - If we're in 'checkin' stage, clears the snooze so the engine can recalc
   * - Returns the updated history array
   */
  const addWeightEntry = useCallback(
    async (date: string, weightKg: number): Promise<WeightPoint[]> => {
      const newPoint: WeightPoint = { date, weight: weightKg };
      setWeightHistory((prev) => {
        const filtered = prev.filter((p) => p.date !== date);
        const next = [...filtered, newPoint]
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(-90);
        AsyncStorage.setItem(KEY_WEIGHT_HISTORY, JSON.stringify(next)).catch(
          () => {}
        );
        return next;
      });

      // Clear checkin snooze stage so engine can recalculate
      if (snoozeStage === "checkin") {
        setSnoozeStage(null);
        setSnoozeUntil(null);
        await Promise.all([
          AsyncStorage.removeItem(KEY_SNOOZE_STAGE),
          AsyncStorage.removeItem(KEY_SNOOZE_UNTIL),
        ]);
      }

      // Also update weight_history synchronously for return value
      const storedRaw = await AsyncStorage.getItem(KEY_WEIGHT_HISTORY);
      return storedRaw ? JSON.parse(storedRaw) : [];
    },
    [snoozeStage]
  );

  /**
   * User tapped "Aplicar −150 kcal".
   * Calls the provided applyFn with the new calorie target, then
   * increments the cycle counter and clears snooze state.
   */
  const applyAdjustment = useCallback(
    async (
      currentTarget: number,
      applyFn: (newCalories: number) => Promise<void>
    ) => {
      const newCalories = currentTarget - ADJUSTMENT_KCAL;
      await applyFn(newCalories);

      const nextCycle = cycleCount + 1;
      const today = getLocalDateString();

      setCycleCount(nextCycle);
      setLastAdjustedDate(today);
      setSnoozeStage(null);
      setSnoozeUntil(null);

      await Promise.all([
        AsyncStorage.setItem(KEY_CYCLE_COUNT, String(nextCycle)),
        AsyncStorage.setItem(KEY_LAST_ADJUSTED, today),
        AsyncStorage.removeItem(KEY_SNOOZE_STAGE),
        AsyncStorage.removeItem(KEY_SNOOZE_UNTIL),
      ]);
    },
    [cycleCount]
  );

  /**
   * User tapped "Agora Não".
   * Sets snooze for SNOOZE_DAYS days and moves stage to 'waiting'.
   * After the timer, the stage auto-transitions to 'checkin' which shows
   * the check-in banner instead of the adjustment modal.
   */
  const snoozeAdjustment = useCallback(async () => {
    const until = new Date();
    until.setDate(until.getDate() + SNOOZE_DAYS);
    const untilStr = until.toISOString().split("T")[0];

    setSnoozeUntil(untilStr);
    setSnoozeStage("waiting");

    await Promise.all([
      AsyncStorage.setItem(KEY_SNOOZE_UNTIL, untilStr),
      AsyncStorage.setItem(KEY_SNOOZE_STAGE, "waiting"),
    ]);
  }, []);

  return {
    isLoading,
    enabled,
    weightHistory,
    analysis,
    cycleCount,
    lastAdjustedDate,
    snoozeStage,
    snoozeUntil,
    shouldShowModal,
    shouldShowCheckinBanner,
    setEnabled,
    addWeightEntry,
    applyAdjustment,
    snoozeAdjustment,
  };
}
