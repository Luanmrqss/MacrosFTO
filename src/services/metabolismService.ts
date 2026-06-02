// ─────────────────────────────────────────────────────────────────────────────
// metabolismService.ts
// Pure math functions for the Adaptive TDEE engine.
// Zero React / AsyncStorage dependencies — fully unit-testable.
// ─────────────────────────────────────────────────────────────────────────────

export interface WeightPoint {
  date: string;   // YYYY-MM-DD
  weight: number; // kg (raw measurement)
  ema?: number;   // kg (computed by computeTimeDecayEMA)
}

export interface MetabolismAnalysis {
  isEligible: boolean;            // meets the 7+ points / 30-day rule
  smoothedWeights: WeightPoint[]; // raw points enriched with .ema
  estimatedTDEE: number | null;   // kcal/day learning from stable periods
  plateauDetected: boolean;       // EMA stagnant across the last windowPoints
  suggestedCalories: number | null; // currentTarget - 150
  weightDeltaKg: number | null;   // EMA change first→last point in window
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseDateUTC(dateStr: string): Date {
  // Parse YYYY-MM-DD without timezone shift
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function daysBetween(dateA: string, dateB: string): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round(
    (parseDateUTC(dateB).getTime() - parseDateUTC(dateA).getTime()) / msPerDay
  );
}

function sortByDate(points: WeightPoint[]): WeightPoint[] {
  return [...points].sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Core Algorithm: Time-Decay EMA ──────────────────────────────────────────
/**
 * Computes a time-aware Exponential Moving Average for a series of weight
 * measurements that may be irregularly spaced.
 *
 * Classic EMA assumes equal time intervals. When a user weighs themselves
 * every few days the standard formula over-smooths. This version adjusts the
 * smoothing factor (α) by the number of days elapsed since the last reading:
 *
 *   α = 1 - exp(−Δdays / halfLifeDays)
 *
 * A halfLifeDays of 7 means a 1-day gap gives α ≈ 0.13 (gentle blend) while a
 * 7-day gap gives α ≈ 0.63 (the new reading has strong influence).
 */
export function computeTimeDecayEMA(
  weights: WeightPoint[],
  halfLifeDays = 7
): WeightPoint[] {
  if (weights.length === 0) return [];

  const sorted = sortByDate(weights);

  return sorted.reduce<WeightPoint[]>((acc, point, i) => {
    if (i === 0) {
      return [{ ...point, ema: point.weight }];
    }
    const prev = acc[i - 1];
    const gap = Math.max(1, daysBetween(prev.date, point.date));
    const alpha = 1 - Math.exp(-gap / halfLifeDays);
    const ema = alpha * point.weight + (1 - alpha) * (prev.ema ?? prev.weight);
    return [...acc, { ...point, ema }];
  }, []);
}

// ─── Plateau Detection ────────────────────────────────────────────────────────
/**
 * Returns true if the EMA curve has been effectively flat over the last
 * `windowPoints` measurements (i.e., total change < thresholdKg).
 *
 * Using 0.3 kg as the default threshold accounts for normal scale variance
 * and hydration fluctuation while still catching genuine stalls.
 */
export function detectPlateau(
  emaPoints: WeightPoint[],
  windowPoints = 7,
  thresholdKg = 0.3
): boolean {
  if (emaPoints.length < windowPoints) return false;

  const window = emaPoints.slice(-windowPoints);
  const emaValues = window.map((p) => p.ema ?? p.weight);
  const minEma = Math.min(...emaValues);
  const maxEma = Math.max(...emaValues);

  return maxEma - minEma < thresholdKg;
}

// ─── TDEE Estimator ───────────────────────────────────────────────────────────
/**
 * Estimates the user's real TDEE by finding "neutral" days where the EMA
 * barely changed (body was in approximate energy balance) and averaging the
 * calories consumed on those days.
 *
 * A day is considered neutral if |ema(t) - ema(t-1)| < 0.08 kg
 * (≈ 288 kcal — below the noise floor of typical scale readings).
 */
export function estimateTDEE(
  emaPoints: WeightPoint[],
  dailyCalories: Record<string, number>,
  neutralThresholdKg = 0.08
): number | null {
  if (emaPoints.length < 2) return null;

  // 1. Filtrar registros dos últimos 30 dias a partir da última pesagem
  const sorted = [...emaPoints].sort((a, b) => a.date.localeCompare(b.date));
  const latestPoint = sorted[sorted.length - 1];
  const latestDate = parseDateUTC(latestPoint.date);
  
  const windowDays = 30;
  const cutoffDate = new Date(latestDate.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const cutoffDateStr = cutoffDate.toISOString().split("T")[0];

  const windowPoints = sorted.filter((p) => p.date >= cutoffDateStr);
  if (windowPoints.length < 2) return null;

  const firstPoint = windowPoints[0];
  const lastPoint = windowPoints[windowPoints.length - 1];
  const totalDays = Math.max(1, daysBetween(firstPoint.date, lastPoint.date));

  // 2. Calcular o consumo calórico médio nos dias em que houve registros (> 0 kcal)
  let totalCalories = 0;
  let loggedDaysCount = 0;

  for (let i = 0; i <= totalDays; i++) {
    const current = new Date(parseDateUTC(firstPoint.date).getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = current.toISOString().split("T")[0];
    const cals = dailyCalories[dateStr];
    if (cals !== undefined && cals > 0) {
      totalCalories += cals;
      loggedDaysCount++;
    }
  }

  // Requisito de dados mínimos: pelo menos 5 dias de diário preenchidos na janela
  if (loggedDaysCount < 5) return null;

  const avgDailyCalories = totalCalories / loggedDaysCount;

  // 3. Calcular a variação de peso (usando os valores de EMA)
  const weightChange = (lastPoint.ema ?? lastPoint.weight) - (firstPoint.ema ?? firstPoint.weight);

  // 4. Aplicar a fórmula adaptativa: TDEE = CalIngeridas - (DeltaPesoKg * 7700 / Dias)
  const rawTDEE = avgDailyCalories - (weightChange * 7700) / totalDays;

  // 5. Aplicar travas de segurança (mínimo 1200 kcal, máximo 5000 kcal)
  const safeTDEE = Math.max(1200, Math.min(5000, rawTDEE));

  return Math.round(safeTDEE);
}


// ─── Eligibility Check ────────────────────────────────────────────────────────
/**
 * Determines whether the engine has enough data to produce reliable analysis.
 * Requires at least `minPoints` weigh-ins within the last `windowDays` days.
 */
export function checkEligibility(
  weights: WeightPoint[],
  minPoints = 7,
  windowDays = 30
): boolean {
  if (weights.length < minPoints) return false;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - windowDays);
  const cutoffStr = cutoff.toISOString().split("T")[0];

  const recent = weights.filter((w) => w.date >= cutoffStr);
  return recent.length >= minPoints;
}

// ─── Master Analysis ─────────────────────────────────────────────────────────
/**
 * Single entry point: runs the full metabolism pipeline and returns a
 * self-contained analysis object for the UI to render.
 */
export function analyzeMetabolism(
  weights: WeightPoint[],
  dailyCalories: Record<string, number>,
  currentTarget: number,
  plateauWindowPoints = 7,
  plateauThresholdKg = 0.3
): MetabolismAnalysis {
  const isEligible = checkEligibility(weights);

  if (!isEligible || weights.length === 0) {
    return {
      isEligible: false,
      smoothedWeights: [],
      estimatedTDEE: null,
      plateauDetected: false,
      suggestedCalories: null,
      weightDeltaKg: null,
    };
  }

  const smoothedWeights = computeTimeDecayEMA(weights);
  const plateauDetected = detectPlateau(
    smoothedWeights,
    plateauWindowPoints,
    plateauThresholdKg
  );
  const estimatedTDEE = estimateTDEE(smoothedWeights, dailyCalories);

  // Weight delta: EMA last point vs. first point in the detection window
  const window = smoothedWeights.slice(-plateauWindowPoints);
  const firstEma = window[0]?.ema ?? null;
  const lastEma = window[window.length - 1]?.ema ?? null;
  const weightDeltaKg =
    firstEma !== null && lastEma !== null
      ? Math.round((lastEma - firstEma) * 100) / 100
      : null;

  return {
    isEligible: true,
    smoothedWeights,
    estimatedTDEE,
    plateauDetected,
    suggestedCalories: plateauDetected ? currentTarget - 150 : null,
    weightDeltaKg,
  };
}
