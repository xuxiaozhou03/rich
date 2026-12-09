import type {
  IdentifyPatternParams,
  PatternMatch,
  TrendSnapshot,
  TrendState,
} from "../types/index.js";
import {
  finite,
  latestAtOrBefore,
} from "../services/alignment.js";
import { allPassed, condition } from "./conditions.js";

const isBullish = (
  state: TrendState | TrendSnapshot | null,
): boolean =>
  state?.direction === "bullish" ||
  state?.direction === "strong_bullish";

export const detectMultiPeriodBullishAlignment = (
  params: IdentifyPatternParams,
  index: number,
  monthlyDirections: TrendSnapshot[],
): PatternMatch => {
  const current = params.dailyKlines[index]!;
  const weeklyState = latestAtOrBefore(params.trendStates, current.date);
  const monthlyState = latestAtOrBefore(monthlyDirections, current.date);
  const closeMa20 = params.dailyFeatures[index]!.values.close_ma20;
  const ma20Slope = params.dailyFeatures[index]!.values.ma20_slope10;
  const conditions = [
    condition(
      "monthly_trend_bullish",
      isBullish(monthlyState),
      monthlyState?.direction ?? null,
      "bullish or strong_bullish",
    ),
    condition(
      "weekly_trend_bullish",
      isBullish(weeklyState),
      weeklyState?.direction ?? null,
      "bullish or strong_bullish",
    ),
    condition(
      "daily_close_above_ma20",
      finite(closeMa20) && closeMa20 > 0,
      closeMa20,
      "> 0",
    ),
    condition(
      "daily_ma20_slope_positive",
      finite(ma20Slope) && ma20Slope > 0,
      ma20Slope,
      "> 0",
    ),
  ];

  return {
    patternId: "MULTI_PERIOD_BULLISH_ALIGNMENT",
    period: "day",
    triggerDate: current.date,
    matched: allPassed(conditions),
    values: {
      monthlyTrend: monthlyState?.direction ?? null,
      weeklyTrend: weeklyState?.direction ?? null,
      dailyCloseMa20: closeMa20,
      dailyMa20Slope10: ma20Slope,
    },
    conditions,
    expiryRule: "immediate",
  };
};
