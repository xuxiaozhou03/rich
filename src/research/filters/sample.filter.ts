import type { PatternEvent, TrendState } from "../../patterns/index.js";
import type { PatternOutcome } from "../../outcomes/index.js";
import type {
  ResearchConfig,
  ResearchGroupBy,
} from "../types/index.js";

export interface ResearchCandidateData {
  event: PatternEvent;
  outcome: PatternOutcome | null;
  category: string;
  direction: TrendState["direction"] | null;
  phase: TrendState["phase"] | null;
}

const latestTrend = (
  trends: TrendState[],
  date: string,
): TrendState | null => {
  let result: TrendState | null = null;
  for (const trend of trends) {
    if (trend.date > date) {
      break;
    }
    result = trend;
  }
  return result;
};

export const filterCandidates = (params: {
  config: ResearchConfig;
  events: PatternEvent[];
  outcomes: PatternOutcome[];
  etfsByCode: Map<string, { category: string }>;
  trendsByCode: Map<string, TrendState[]>;
  groupBy: ResearchGroupBy[];
}): ResearchCandidateData[] => {
  const outcomeMap = new Map(
    params.outcomes.map((outcome) => [outcome.patternEventId, outcome]),
  );
  const patternIds = new Set(params.config.patternIds);
  const etfCodes = params.config.etfCodes
    ? new Set(params.config.etfCodes)
    : null;
  const categories = params.config.categories
    ? new Set(params.config.categories)
    : null;
  const directions = params.config.directions
    ? new Set(params.config.directions)
    : null;
  const phases = params.config.phases
    ? new Set(params.config.phases)
    : null;

  const candidates: ResearchCandidateData[] = [];
  for (const event of params.events) {
    if (!patternIds.has(event.patternId)) {
      continue;
    }
    if (etfCodes && !etfCodes.has(event.code)) {
      continue;
    }
    if (
      params.config.startDate &&
      event.triggerDate < params.config.startDate
    ) {
      continue;
    }
    if (
      params.config.endDate &&
      event.triggerDate > params.config.endDate
    ) {
      continue;
    }
    const etf = params.etfsByCode.get(event.code);
    if (!etf) {
      continue;
    }
    if (categories && !categories.has(etf.category)) {
      continue;
    }
    const trend = latestTrend(
      params.trendsByCode.get(event.code) ?? [],
      event.triggerDate,
    );
    if (directions && (!trend || !directions.has(trend.direction))) {
      continue;
    }
    if (phases && (!trend || !phases.has(trend.phase))) {
      continue;
    }
    if (
      (params.groupBy.includes("direction") ||
        params.groupBy.includes("phase")) &&
      !trend
    ) {
      continue;
    }
    candidates.push({
      event,
      outcome: outcomeMap.get(event.id) ?? null,
      category: etf.category,
      direction: trend?.direction ?? null,
      phase: trend?.phase ?? null,
    });
  }
  return candidates;
};
