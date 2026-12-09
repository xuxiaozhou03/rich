import type {
  FeatureKline,
  FeaturePoint,
} from "../../features/index.js";
import type {
  IndicatorPoint,
  KlinePeriod,
} from "../../indicators/index.js";

export type TrendDirection =
  | "strong_bullish"
  | "bullish"
  | "sideways"
  | "bearish"
  | "strong_bearish"
  | "insufficient";

export type TrendPhase =
  | "starting"
  | "accelerating"
  | "pullback"
  | "recovering"
  | "weakening"
  | "ending"
  | "ongoing"
  | "sideways"
  | "insufficient";

export interface TrendStateValues {
  ma20: number | null;
  ma60: number | null;
  ma120: number | null;
  adx14: number | null;
  plusDI: number | null;
  minusDI: number | null;
  ma20Slope10: number | null;
  ma60Slope10: number | null;
}

export interface TrendState {
  code: string;
  date: string;
  direction: TrendDirection;
  phase: TrendPhase;
  period: KlinePeriod;
  values: TrendStateValues;
}

export interface TrendSnapshot {
  code: string;
  date: string;
  direction: TrendDirection;
  period: KlinePeriod;
}

export type PatternId =
  | "MA_CONVERGENCE_BREAKOUT"
  | "RANGE_VOLUME_BREAKOUT"
  | "BULLISH_LOW_VOLUME_PULLBACK"
  | "PULLBACK_TREND_RECOVERY"
  | "VOLATILITY_CONTRACTION_EXPANSION"
  | "MULTI_PERIOD_BULLISH_ALIGNMENT";

export type PatternStatus = "active" | "expired";
export type PatternActual = number | string | boolean | null;

export interface PatternCondition {
  key: string;
  passed: boolean;
  actual: PatternActual;
  expected: string;
}

export interface PatternEvent {
  id: string;
  code: string;
  patternId: PatternId;
  period: "day" | "week" | "month";
  triggerDate: string;
  status: PatternStatus;
  values: Record<string, PatternActual>;
  conditions: PatternCondition[];
  createdAt: string;
}

export interface PatternMatch {
  patternId: PatternId;
  period: "day" | "week" | "month";
  triggerDate: string;
  matched: boolean;
  values: Record<string, PatternActual>;
  conditions: PatternCondition[];
  expiryRule: "daily" | "weekly" | "immediate";
}

export interface IdentifyTrendParams {
  code: string;
  klines: FeatureKline[];
  indicators: IndicatorPoint[];
  features: FeaturePoint[];
}

export interface IdentifyPatternParams {
  code: string;
  dailyKlines: FeatureKline[];
  weeklyKlines: FeatureKline[];
  monthlyKlines: FeatureKline[];
  dailyIndicators: IndicatorPoint[];
  weeklyIndicators: IndicatorPoint[];
  monthlyIndicators: IndicatorPoint[];
  dailyFeatures: FeaturePoint[];
  weeklyFeatures: FeaturePoint[];
  monthlyFeatures: FeaturePoint[];
  trendStates: TrendState[];
}

export interface TrendServiceContract {
  identify(params: IdentifyTrendParams): TrendState[];
}

export interface PatternServiceContract {
  identify(params: IdentifyPatternParams): PatternEvent[];
}
