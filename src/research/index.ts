export { ResearchConfigDefaults } from "./config/index.js";
export { applyPatternOverrides } from "./config/pattern-overrides.js";
export {
  ResearchInputError,
  ResearchService,
  type ResearchSourceData,
} from "./services/research.service.js";
export { ResearchExperimentService } from "./services/experiment.service.js";
export { ResearchRepository } from "./repositories/research.repository.js";
export type {
  CreateExperimentParams,
  ResearchConfig,
  ResearchDurationStats,
  ResearchExperiment,
  ResearchExperimentConfig,
  ResearchExperimentResult,
  ResearchGroupBy,
  ResearchGroupResult,
  ResearchResult,
  ResearchReturnStats,
  ResearchRiskStats,
  ResearchRun,
  ResearchSample,
  ResearchSampleLevel,
  ResearchSampleMode,
  ResearchStatus,
  ResearchSustainedStats,
  ResearchTargetStats,
} from "./types/index.js";
