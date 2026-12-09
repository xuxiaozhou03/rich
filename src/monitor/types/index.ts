import type {
  PatternEvent,
  TrendState,
} from "../../patterns/index.js";
import type { PatternOutcome } from "../../outcomes/index.js";
import type {
  ResearchExperiment,
  ResearchGroupResult,
  ResearchRun,
} from "../../research/index.js";

export type Resonance =
  | "bullish"
  | "bearish"
  | "mixed"
  | "insufficient";

export interface MonitorEtfItem {
  code: string;
  name: string;
  category: string;
  scale: number;
  latestDate: string;
  latestClose: number;
  dailyTrend: TrendState | null;
  weeklyTrend: TrendState | null;
  monthlyTrend: TrendState | null;
  mainDirection: string;
  mainPhase: string;
  activePatterns: PatternEvent[];
  resonance: Resonance;
}

export interface MonitorSummary {
  totalEtfs: number;
  strongBullish: number;
  bullish: number;
  sideways: number;
  bearish: number;
  strongBearish: number;
  insufficient: number;
  activePatternCount: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MonitorEtfDetail {
  etf: {
    code: string;
    name: string;
    category: string;
    indexCode: string;
    indexName: string;
    scale: number;
    premiumRate: number | null;
  };
  latestDate: string | null;
  latestClose: number | null;
  dailyTrend: TrendState | null;
  weeklyTrend: TrendState | null;
  monthlyTrend: TrendState | null;
}

export interface MonitorPatternDetail {
  event: PatternEvent;
  trend: TrendState | null;
  outcome: PatternOutcome | null;
}

export interface MonitorResearchDetail {
  run: ResearchRun;
  results: ResearchGroupResult[];
}

export interface MonitorExperimentDetail {
  experiment: ResearchExperiment;
}
