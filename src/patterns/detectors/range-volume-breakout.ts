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

export const detectRangeVolumeBreakout = (
  params: IdentifyPatternParams,
  index: number,
  config: PatternConfigType = PatternConfig,
): PatternMatch => {
  const period = config.patterns.rangeBreakout.period;
  const currentKline = params.weeklyKlines[index]!;
  const recentRange = params.weeklyKlines.slice(index - period + 1, index + 1);
  const breakoutWindow = params.weeklyKlines.slice(index - period, index);
  const highestRecent = Math.max(...recentRange.map((kline) => kline.high));
  const lowestRecent = Math.min(...recentRange.map((kline) => kline.low));
  const rangeWidth =
    index >= period - 1 && lowestRecent !== 0
      ? highestRecent / lowestRecent - 1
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
      "range_width_within_limit",
      finite(rangeWidth) &&
        rangeWidth <= config.patterns.rangeBreakout.maxRangeWidth,
      rangeWidth,
      `range width <= ${config.patterns.rangeBreakout.maxRangeWidth}`,
    ),
    condition(
      "close_above_previous_20_high",
      finite(breakoutPrice) && currentKline.close > breakoutPrice,
      breakoutPrice,
      "close > previous 20-week high",
    ),
    condition(
      "volume_above_threshold",
      finite(volumeRatio) &&
        volumeRatio > config.patterns.rangeBreakout.volumeRatio,
      volumeRatio,
      `volume ratio > ${config.patterns.rangeBreakout.volumeRatio}`,
    ),
    condition(
      "close_above_ma20",
      finite(ma20) && currentKline.close > ma20,
      ma20,
      "close > MA20",
    ),
  ];

  return {
    patternId: "RANGE_VOLUME_BREAKOUT",
    period: "week",
    triggerDate: currentKline.date,
    matched: allPassed(conditions),
    values: {
      rangeWidth,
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
