export {
  PatternConfig,
  type PatternConfigType,
  type PatternServiceOptions,
} from "./config/index.js";
export {
  PatternAnalysisService,
  type AnalyzePatternParams,
  type PatternAnalysisResult,
} from "./services/pattern-analysis.service.js";
export {
  PatternService,
  patternService,
} from "./services/pattern.service.js";
export {
  TrendService,
  trendService,
} from "./services/trend.service.js";
export { PatternRepository } from "./repositories/pattern.repository.js";
export { TrendRepository } from "./repositories/trend.repository.js";
export type {
  IdentifyPatternParams,
  IdentifyTrendParams,
  PatternActual,
  PatternCondition,
  PatternEvent,
  PatternId,
  PatternStatus,
  TrendDirection,
  TrendPhase,
  TrendSnapshot,
  TrendState,
  TrendStateValues,
} from "./types/index.js";
