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

const linearQuantile = (values: number[], probability: number): number => {
  const sorted = [...values].sort((left, right) => left - right);
  const position = (sorted.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const lower = sorted[lowerIndex]!;
  const upper = sorted[upperIndex]!;
  return lower + (position - lowerIndex) * (upper - lower);
};

export const detectVolatilityContractionExpansion = (
  params: IdentifyPatternParams,
  index: number,
  config: PatternConfigType = PatternConfig,
): PatternMatch => {
  const patternConfig = config.patterns.volatilityExpansion;
  const current = params.dailyKlines[index]!;
  const currentWidth = params.dailyFeatures[index]!.values.boll_width;
  const historicalWidths: number[] = [];
  for (
    let priorIndex = index - 1;
    priorIndex >= 0 && historicalWidths.length < patternConfig.bollPeriod;
    priorIndex -= 1
  ) {
    const width = params.dailyFeatures[priorIndex]!.values.boll_width;
    if (finite(width)) {
      historicalWidths.push(width);
    }
  }
  const quantile =
    historicalWidths.length === patternConfig.bollPeriod
      ? linearQuantile(historicalWidths, patternConfig.bollQuantile)
      : null;
  const breakoutPrice =
    index >= patternConfig.breakoutPeriod
      ? Math.max(
          ...params.dailyKlines
            .slice(index - patternConfig.breakoutPeriod, index)
            .map((kline) => kline.high),
        )
      : null;
  const previousAverageVolume =
    index >= patternConfig.volumePeriod
      ? mean(
          params.dailyKlines
            .slice(index - patternConfig.volumePeriod, index)
            .map((kline) => kline.volume),
        )
      : null;
  const volumeRatio =
    finite(previousAverageVolume) && previousAverageVolume !== 0
      ? current.volume / previousAverageVolume
      : null;
  const ma20 = params.dailyIndicators[index]!.values.sma20;
  const conditions = [
    condition(
      "boll_width_below_quantile",
      finite(currentWidth) &&
        finite(quantile) &&
        currentWidth < quantile,
      currentWidth,
      `boll width < historical 20% quantile (${quantile ?? "insufficient"})`,
    ),
    condition(
      "close_above_previous_20_high",
      finite(breakoutPrice) && current.close > breakoutPrice,
      breakoutPrice,
      "close > previous 20-day high",
    ),
    condition(
      "volume_above_previous_20_average",
      finite(volumeRatio) && volumeRatio > 1,
      volumeRatio,
      "volume ratio > 1",
    ),
    condition(
      "close_above_ma20",
      finite(ma20) && current.close > ma20,
      ma20,
      "close > MA20",
    ),
  ];

  return {
    patternId: "VOLATILITY_CONTRACTION_EXPANSION",
    period: "day",
    triggerDate: current.date,
    matched: allPassed(conditions),
    values: {
      currentBollWidth: currentWidth,
      historicalQuantile: quantile,
      breakoutAmplitude:
        finite(breakoutPrice) && breakoutPrice !== 0
          ? current.close / breakoutPrice - 1
          : null,
      volumeRatio,
    },
    conditions,
    expiryRule: "daily",
  };
};
