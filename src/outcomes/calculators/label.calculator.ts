import { OutcomeConfig } from "../config/index.js";
import type {
  OutcomeLabel,
  OutcomeWindow,
} from "../types/index.js";

export const calculateOutcomeLabel = (
  window: OutcomeWindow,
  futureReturn: number,
  maxFavorableExcursion: number,
  maxAdverseExcursion: number,
): OutcomeLabel => {
  const sustained = OutcomeConfig.sustained[window as 20 | 40 | 60];
  if (
    sustained &&
    futureReturn >= sustained.minimumReturn - 1e-12 &&
    maxAdverseExcursion >= sustained.minimumAdverseExcursion - 1e-12
  ) {
    return "sustained_uptrend";
  }
  if (futureReturn > 0) {
    return "positive";
  }
  if (
    futureReturn <= 0 &&
    maxFavorableExcursion < OutcomeConfig.negativeMaxFavorable
  ) {
    return "negative";
  }
  return "sideways";
};
