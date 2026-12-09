import {
  PatternConfig,
  type PatternConfigType,
} from "../config/index.js";
import type {
  IdentifyPatternParams,
  PatternMatch,
} from "../types/index.js";
import { finite, mean } from "../services/alignment.js";
import { detectBullishLowVolumePullback } from "./bullish-low-volume-pullback.js";
import { allPassed, condition } from "./conditions.js";

export const detectPullbackTrendRecovery = (
  params: IdentifyPatternParams,
  index: number,
  config: PatternConfigType = PatternConfig,
): PatternMatch => {
  const recoveryConfig = config.patterns.pullbackRecovery;
  const current = params.dailyKlines[index]!;
  const previous = params.dailyKlines[index - 1];
  const ma20 = params.dailyIndicators[index]!.values.sma20;
  const start = Math.max(0, index - recoveryConfig.lookbackDays + 1);
  const priorPullbacks: Array<ReturnType<typeof detectBullishLowVolumePullback>> = [];
  for (let priorIndex = start; priorIndex <= index; priorIndex += 1) {
    const match = detectBullishLowVolumePullback(
      params,
      priorIndex,
      params.trendStates,
      config,
    );
    if (match.matched) {
      priorPullbacks.push(match);
    }
  }
  const latestPullback = priorPullbacks.at(-1);
  const priorFiveVolume =
    index >= recoveryConfig.volumePeriod
      ? mean(
          params.dailyKlines
            .slice(index - recoveryConfig.volumePeriod, index)
            .map((kline) => kline.volume),
        )
      : null;
  const volumeRatio =
    finite(priorFiveVolume) && priorFiveVolume !== 0
      ? current.volume / priorFiveVolume
      : null;
  const ma20Deviation =
    finite(ma20) && ma20 !== 0 ? current.close / ma20 - 1 : null;
  const conditions = [
    condition(
      "previous_low_volume_pullback",
      priorPullbacks.length > 0,
      priorPullbacks.length,
      "at least one occurrence in the last 20 days",
    ),
    condition(
      "close_above_daily_ma20",
      finite(ma20) && current.close > ma20,
      ma20,
      "close > daily MA20",
    ),
    condition(
      "close_above_previous_close",
      previous !== undefined && current.close > previous.close,
      previous?.close ?? null,
      "close > previous close",
    ),
    condition(
      "volume_above_previous_five_average",
      finite(volumeRatio) && volumeRatio > 1,
      volumeRatio,
      "volume > previous 5-day average",
    ),
  ];

  return {
    patternId: "PULLBACK_TREND_RECOVERY",
    period: "day",
    triggerDate: current.date,
    matched: allPassed(conditions),
    values: {
      priorPullbackAmplitude:
        latestPullback?.values.pullbackAmplitude ?? null,
      ma20Deviation,
      volumeRatio,
    },
    conditions,
    expiryRule: "daily",
  };
};
