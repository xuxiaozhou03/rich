import type { OutcomeMetric } from "../../outcomes/index.js";
import type { ResearchRiskStats } from "../types/index.js";
import {
  mean,
  median,
  quantile,
} from "./basic-stats.calculator.js";
import { wilsonInterval } from "./confidence-interval.calculator.js";

const numeric = (
  metrics: OutcomeMetric[],
  field: "maxFavorableExcursion" | "maxAdverseExcursion",
): number[] =>
  metrics
    .map((metric) => metric[field])
    .filter((value): value is number => value !== null);

const exceededRate = (
  metrics: OutcomeMetric[],
  field:
    | "withinDrawdown3Pct"
    | "withinDrawdown5Pct"
    | "withinDrawdown10Pct",
) => {
  const available = metrics.filter((metric) => metric[field] !== null);
  const exceeded = available.filter((metric) => metric[field] === false).length;
  return {
    rate: available.length > 0 ? exceeded / available.length : null,
    ci: wilsonInterval(exceeded, available.length),
  };
};

export const calculateRiskStats = (
  metrics: OutcomeMetric[],
): ResearchRiskStats => {
  const mfe = numeric(metrics, "maxFavorableExcursion");
  const mae = numeric(metrics, "maxAdverseExcursion");
  const drawdown3 = exceededRate(metrics, "withinDrawdown3Pct");
  const drawdown5 = exceededRate(metrics, "withinDrawdown5Pct");
  const drawdown10 = exceededRate(metrics, "withinDrawdown10Pct");
  return {
    meanMfe: mean(mfe),
    medianMfe: median(mfe),
    meanMae: mean(mae),
    medianMae: median(mae),
    maeQ10: quantile(mae, 0.1),
    maeQ90: quantile(mae, 0.9),
    drawdown3Rate: drawdown3.rate,
    drawdown3RateCI: drawdown3.ci,
    drawdown5Rate: drawdown5.rate,
    drawdown5RateCI: drawdown5.ci,
    drawdown10Rate: drawdown10.rate,
    drawdown10RateCI: drawdown10.ci,
  };
};
