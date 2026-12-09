import type { OutcomeMetric } from "../../outcomes/index.js";
import type { ResearchDurationStats } from "../types/index.js";
import { mean, median } from "./basic-stats.calculator.js";

const values = (
  metrics: OutcomeMetric[],
  field:
    | "positiveDayRatio"
    | "gain3Days"
    | "gain5Days"
    | "gain10Days"
    | "maxHighDay",
): number[] =>
  metrics
    .map((metric) => metric[field])
    .filter((value): value is number => value !== null);

export const calculateDurationStats = (
  metrics: OutcomeMetric[],
): ResearchDurationStats => {
  const ratios = values(metrics, "positiveDayRatio");
  const maxHighDays = values(metrics, "maxHighDay");
  return {
    meanPositiveDayRatio: mean(ratios),
    medianPositiveDayRatio: median(ratios),
    meanGain3Days: mean(values(metrics, "gain3Days")),
    meanGain5Days: mean(values(metrics, "gain5Days")),
    meanGain10Days: mean(values(metrics, "gain10Days")),
    meanMaxHighDay: mean(maxHighDays),
    medianMaxHighDay: median(maxHighDays),
  };
};
