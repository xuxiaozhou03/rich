import type { IndicatorInput } from "../../indicators/index.js";
import type { PatternEvent } from "../../patterns/index.js";

export type OutcomeWindow = 5 | 10 | 20 | 40 | 60;

export type OutcomeLabel =
  | "sustained_uptrend"
  | "positive"
  | "negative"
  | "sideways"
  | "insufficient";

export interface OutcomeOverlap {
  previousSamePatternTriggerDate: string | null;
  daysSincePreviousSamePattern: number | null;
  overlapsPreviousSamePattern20D: boolean;
  overlapsPreviousSamePattern60D: boolean;
}

export interface OutcomeMetric {
  window: OutcomeWindow;
  futureReturn: number | null;
  maxFavorableExcursion: number | null;
  maxAdverseExcursion: number | null;
  maxHighDay: number | null;
  minLowDay: number | null;
  positiveDays: number | null;
  positiveDayRatio: number | null;
  gain3Reached: boolean | null;
  gain3Days: number | null;
  gain5Reached: boolean | null;
  gain5Days: number | null;
  gain10Reached: boolean | null;
  gain10Days: number | null;
  withinDrawdown3Pct: boolean | null;
  withinDrawdown5Pct: boolean | null;
  withinDrawdown10Pct: boolean | null;
  label: OutcomeLabel;
}

export interface PatternOutcome {
  id: string;
  patternEventId: string;
  code: string;
  patternId: string;
  triggerDate: string;
  basePrice: number;
  overlap: OutcomeOverlap;
  metrics: OutcomeMetric[];
  createdAt: string;
  updatedAt: string;
}

export interface OutcomeKline extends IndicatorInput {
  date: string;
}

export interface CalculateOutcomeParams {
  patternEvent: PatternEvent;
  dailyKlines: OutcomeKline[];
  previousSamePatternEvent?: PatternEvent;
}

export interface OutcomeServiceContract {
  calculate(params: CalculateOutcomeParams): PatternOutcome;
}

export interface OutcomeBatchParams {
  events: PatternEvent[];
  dailyKlinesByCode: Map<string, OutcomeKline[]>;
}

export interface OutcomeFailure {
  patternEventId: string;
  code: string;
  triggerDate: string;
  message: string;
}

export interface OutcomeBatchServiceContract {
  calculateByEvents(params: OutcomeBatchParams): Promise<PatternOutcome[]>;
}
