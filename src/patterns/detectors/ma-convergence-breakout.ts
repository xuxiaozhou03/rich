import {
  PatternConfig,
  type PatternConfigType,
} from "../config/index.js";
import type {
  IdentifyPatternParams,
  PatternMatch,
} from "../types/index.js";
import { finite, mean } from "../services/alignment.js";
import { allPassed, condition } from "./conditions.js";

export const detectMaConvergenceBreakout = (
  params: IdentifyPatternParams,
  index: number,
  config: PatternConfigType = PatternConfig,
): PatternMatch => {
  const period = config.patterns.maConvergence.period;
  const currentKline = params.weeklyKlines[index]!;
  const convergenceWindow = params.weeklyFeatures.slice(index - period + 1, index + 1);
  const breakoutWindow = params.weeklyKlines.slice(index - period, index);
  const deviations = convergenceWindow.map(
    (point) => point.values.ma20_ma60,
  );
  const convergenceValid =
    index >= period &&
    deviations.length === period &&
    deviations.every(finite);
  const minDeviation = convergenceValid
    ? Math.min(...deviations.map((value) => Math.abs(value!)))
    : null;
  const breakoutPrice =
    breakoutWindow.length === period
      ? Math.max(...breakoutWindow.map((kline) => kline.high))
      : null;
  const previousAverageVolume =
    breakoutWindow.length === period
      ? mean(breakoutWindow.map((kline) => kline.volume))
      : null;
  const volumeRatio =
    finite(previousAverageVolume) && previousAverageVolume !== 0
      ? currentKline.volume / previousAverageVolume
      : null;
  const ma20 = params.weeklyIndicators[index]!.values.sma20;
  const conditions = [
    condition(
      "ma_converged_within_20_weeks",
      finite(minDeviation) &&
        minDeviation <= config.patterns.maConvergence.maxDeviation,
      minDeviation,
      `absolute MA20/MA60 deviation <= ${config.patterns.maConvergence.maxDeviation}`,
    ),
    condition(
      "close_above_previous_20_high",
      finite(breakoutPrice) && currentKline.close > breakoutPrice,
      breakoutPrice,
      "close > previous 20-week high",
    ),
    condition(
      "close_above_ma20",
      finite(ma20) && currentKline.close > ma20,
      ma20,
      "close > MA20",
    ),
    condition(
      "volume_above_previous_20_average",
      finite(volumeRatio) && volumeRatio > 1,
      volumeRatio,
      "volume ratio > 1",
    ),
  ];

  return {
    patternId: "MA_CONVERGENCE_BREAKOUT",
    period: "week",
    triggerDate: currentKline.date,
    matched: allPassed(conditions),
    values: {
      convergenceDeviation: minDeviation,
      breakoutPrice,
      breakoutAmplitude:
        finite(breakoutPrice) && breakoutPrice !== 0
          ? currentKline.close / breakoutPrice - 1
          : null,
      volumeRatio,
    },
    conditions,
    expiryRule: "weekly",
  };
};
