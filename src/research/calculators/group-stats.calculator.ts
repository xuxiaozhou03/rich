import type { OutcomeWindow } from "../../outcomes/index.js";
import type {
  ResearchGroupBy,
  ResearchGroupResult,
  ResearchSample,
} from "../types/index.js";
import { sampleLevel } from "./basic-stats.calculator.js";
import { calculateDurationStats } from "./duration-stats.calculator.js";
import {
  calculateReturnStats,
  calculateSustainedStats,
  calculateTargetStats,
} from "./return-stats.calculator.js";
import { calculateRiskStats } from "./risk-stats.calculator.js";

export interface ResearchGroupBucket {
  key: string;
  value: string;
  eventCount: number;
  samples: ResearchSample[];
  incompleteSampleCount: number;
  window: OutcomeWindow;
  patternId: string;
}

export const calculateGroupResult = (
  bucket: ResearchGroupBucket,
): ResearchGroupResult => {
  const metrics = bucket.samples.map((sample) => sample.metric);
  return {
    groupKey: bucket.key,
    groupValue: bucket.value,
    patternId: bucket.patternId,
    window: bucket.window,
    eventCount: bucket.eventCount,
    validSampleCount: bucket.samples.length,
    incompleteSampleCount: bucket.incompleteSampleCount,
    sampleLevel: sampleLevel(bucket.samples.length),
    returnStats: calculateReturnStats(metrics),
    sustainedStats: calculateSustainedStats(metrics),
    targetStats: calculateTargetStats(metrics),
    riskStats: calculateRiskStats(metrics),
    durationStats: calculateDurationStats(metrics),
    sampleEventIds: bucket.samples.map((sample) => sample.event.id),
  };
};

export const grouping = (
  sample: Pick<
    ResearchSample,
    "event" | "category" | "direction" | "phase"
  >,
  groupBy: ResearchGroupBy[],
): { key: string; value: string } => ({
  key: groupBy.length > 0 ? groupBy.join("+") : "all",
  value:
    groupBy.length > 0
      ? groupBy
          .map((dimension) => {
            if (dimension === "pattern") {
              return sample.event.patternId;
            }
            if (dimension === "category") {
              return sample.category;
            }
            if (dimension === "direction") {
              return sample.direction ?? "insufficient";
            }
            return sample.phase ?? "insufficient";
          })
          .join("|")
      : "all",
});
