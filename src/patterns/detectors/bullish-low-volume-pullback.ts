import {
  PatternConfig,
  type PatternConfigType,
} from "../config/index.js";
import type {
  IdentifyPatternParams,
  PatternMatch,
  TrendState,
} from "../types/index.js";
import {
  finite,
  latestAtOrBefore,
  mean,
} from "../services/alignment.js";
import { allPassed, condition } from "./conditions.js";

const isBullishTrend = (state: TrendState | null): boolean =>
  state?.direction === "bullish" ||
  state?.direction === "strong_bullish";

export const detectBullishLowVolumePullback = (
  params: IdentifyPatternParams,
  index: number,
  states: TrendState[] = params.trendStates,
  config: PatternConfigType = PatternConfig,
): PatternMatch => {
  const patternConfig = config.patterns.lowVolumePullback;
  const current = params.dailyKlines[index]!;
  const weeklyState = latestAtOrBefore(states, current.date);
  const weeklyMa60 = weeklyState?.values.ma60 ?? null;

  const downDays =
    index >= patternConfig.pullbackDays
      ? params.dailyKlines
          .slice(index - patternConfig.pullbackDays + 1, index + 1)
          .filter(
            (kline, offset, rows) =>
              kline.close <
              (offset === 0
                ? params.dailyKlines[index - patternConfig.pullbackDays]!.close
                : rows[offset - 1]!.close),
          ).length
      : null;
  const fiveDayVolume =
    index >= patternConfig.pullbackDays - 1
      ? mean(
          params.dailyKlines
            .slice(index - patternConfig.pullbackDays + 1, index + 1)
            .map((kline) => kline.volume),
        )
      : null;
  const priorTwentyVolume =
    index >= patternConfig.pullbackDays + 20 - 1
      ? mean(
          params.dailyKlines
            .slice(
              index - patternConfig.pullbackDays - 19,
              index - patternConfig.pullbackDays + 1,
            )
            .map((kline) => kline.volume),
        )
      : null;
  const volumeRatio =
    finite(fiveDayVolume) &&
    finite(priorTwentyVolume) &&
    priorTwentyVolume !== 0
      ? fiveDayVolume / priorTwentyVolume
      : null;
  const previousHighestClose =
    index >= 20
      ? Math.max(
          ...params.dailyKlines
            .slice(index - 20, index)
            .map((kline) => kline.close),
        )
      : null;
  const pullbackAmplitude =
    finite(previousHighestClose) && previousHighestClose !== 0
      ? current.close / previousHighestClose - 1
      : null;
  const ma60Deviation =
    finite(weeklyMa60) && weeklyMa60 !== 0
      ? current.close / weeklyMa60 - 1
      : null;

  const conditions = [
    condition(
      "weekly_trend_bullish",
      isBullishTrend(weeklyState),
      weeklyState?.direction ?? null,
      "bullish or strong_bullish",
    ),
    condition(
      "minimum_down_days",
      finite(downDays) && downDays >= patternConfig.minimumDownDays,
      downDays,
      `>= ${patternConfig.minimumDownDays}`,
    ),
    condition(
      "close_above_weekly_ma60",
      finite(weeklyMa60) && current.close > weeklyMa60,
      weeklyMa60,
      "daily close > weekly MA60",
    ),
    condition(
      "low_volume",
      finite(volumeRatio) && volumeRatio < patternConfig.volumeRatio,
      volumeRatio,
      `< ${patternConfig.volumeRatio}`,
    ),
    condition(
      "drawdown_within_limit",
      finite(pullbackAmplitude) &&
        Math.abs(pullbackAmplitude) <= patternConfig.maxDrawdown,
      pullbackAmplitude,
      `absolute drawdown <= ${patternConfig.maxDrawdown}`,
    ),
  ];

  return {
    patternId: "BULLISH_LOW_VOLUME_PULLBACK",
    period: "day",
    triggerDate: current.date,
    matched: allPassed(conditions),
    values: {
      pullbackAmplitude,
      fiveDayAverageVolume: fiveDayVolume,
      twentyDayAverageVolume: priorTwentyVolume,
      volumeRatio,
      ma60Deviation,
    },
    conditions,
    expiryRule: "daily",
  };
};
