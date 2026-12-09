import type { OutcomeWindow } from "../../outcomes/index.js";
import type {
  PatternEvent,
  TrendDirection,
  TrendPhase,
} from "../../patterns/index.js";

export type ResearchSampleMode = "all" | "non_overlapping";
export type ResearchGroupBy =
  | "pattern"
  | "category"
  | "direction"
  | "phase";

export type ResearchStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed";

export interface ResearchConfig {
  name: string;
  patternIds: string[];
  etfCodes?: string[];
  categories?: string[];
  directions?: TrendDirection[];
  phases?: TrendPhase[];
  startDate?: string;
  endDate?: string;
  windows: OutcomeWindow[];
  sampleMode: ResearchSampleMode;
  groupBy: ResearchGroupBy[];
}

export interface ResearchRun {
  id: string;
  name: string;
  config: ResearchConfig;
  status: ResearchStatus;
  startedAt: string | null;
  completedAt: string | null;
  error: string | null;
  createdAt: string;
}

export interface ResearchStatsResult {
  mean: number | null;
  median: number | null;
  std: number | null;
  min: number | null;
  max: number | null;
  q25: number | null;
  q75: number | null;
}

export interface ResearchReturnStats extends ResearchStatsResult {
  positiveRate: number | null;
  positiveRateCI: [number, number] | null;
}

export interface ResearchSustainedStats {
  count: number;
  rate: number | null;
  rateCI: [number, number] | null;
  positiveCount: number;
  positiveRate: number | null;
  negativeCount: number;
  negativeRate: number | null;
  sidewaysCount: number;
  sidewaysRate: number | null;
}

export interface ResearchTargetStats {
  gain3ReachedCount: number;
  gain3Rate: number | null;
  gain3RateCI: [number, number] | null;
  gain3MissedCount: number;
  gain5ReachedCount: number;
  gain5Rate: number | null;
  gain5RateCI: [number, number] | null;
  gain5MissedCount: number;
  gain10ReachedCount: number;
  gain10Rate: number | null;
  gain10RateCI: [number, number] | null;
  gain10MissedCount: number;
}

export interface ResearchRiskStats {
  meanMfe: number | null;
  medianMfe: number | null;
  meanMae: number | null;
  medianMae: number | null;
  maeQ10: number | null;
  maeQ90: number | null;
  drawdown3Rate: number | null;
  drawdown3RateCI: [number, number] | null;
  drawdown5Rate: number | null;
  drawdown5RateCI: [number, number] | null;
  drawdown10Rate: number | null;
  drawdown10RateCI: [number, number] | null;
}

export interface ResearchDurationStats {
  meanPositiveDayRatio: number | null;
  medianPositiveDayRatio: number | null;
  meanGain3Days: number | null;
  meanGain5Days: number | null;
  meanGain10Days: number | null;
  meanMaxHighDay: number | null;
  medianMaxHighDay: number | null;
}

export type ResearchSampleLevel =
  | "insufficient"
  | "low"
  | "medium"
  | "high";

export interface ResearchGroupResult {
  groupKey: string;
  groupValue: string;
  patternId: string;
  window: OutcomeWindow;
  eventCount: number;
  validSampleCount: number;
  incompleteSampleCount: number;
  sampleLevel: ResearchSampleLevel;
  returnStats: ResearchReturnStats;
  sustainedStats: ResearchSustainedStats;
  targetStats: ResearchTargetStats;
  riskStats: ResearchRiskStats;
  durationStats: ResearchDurationStats;
  sampleEventIds: string[];
}

export interface ResearchResult extends ResearchGroupResult {
  id: string;
  researchRunId: string;
  createdAt: string;
}

export interface ResearchExperiment {
  id: string;
  name: string;
  patternId: string;
  config: ResearchExperimentConfig;
  status: ResearchStatus;
  result: ResearchExperimentResult | null;
  createdAt: string;
  completedAt: string | null;
  error: string | null;
}

export interface CreateExperimentParams {
  name: string;
  patternId: string;
  etfCodes?: string[];
  categories?: string[];
  startDate?: string;
  endDate?: string;
  windows: OutcomeWindow[];
  sampleMode: ResearchSampleMode;
  parameterSets: Array<Record<string, number | string | boolean>>;
}

export interface ResearchExperimentConfig extends CreateExperimentParams {}

export interface ResearchExperimentResult {
  experimentId: string;
  patternId: string;
  parameterResults: Array<{
    parameterSet: Record<string, number | string | boolean>;
    groups: ResearchGroupResult[];
  }>;
}

export interface ResearchSample {
  event: PatternEvent;
  metric: import("../../outcomes/index.js").OutcomeMetric;
  category: string;
  direction: TrendDirection | null;
  phase: TrendPhase | null;
}
