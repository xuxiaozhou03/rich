export { OutcomeConfig } from "./config/index.js";
export { OutcomeBatchService } from "./services/outcome-batch.service.js";
export {
  OutcomeCalculationError,
  OutcomeService,
  outcomeService,
} from "./services/outcome.service.js";
export { OutcomeRepository } from "./repositories/outcome.repository.js";
export type {
  CalculateOutcomeParams,
  OutcomeBatchParams,
  OutcomeBatchServiceContract,
  OutcomeFailure,
  OutcomeKline,
  OutcomeLabel,
  OutcomeMetric,
  OutcomeOverlap,
  OutcomeServiceContract,
  OutcomeWindow,
  PatternOutcome,
} from "./types/index.js";
