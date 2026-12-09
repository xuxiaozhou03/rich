import type { FeatureKline, FeatureValues } from "../types/index.js";
import type { IndicatorPoint, IndicatorValues } from "../../indicators/index.js";
import { finiteOrNull, indicatorValue, ratio } from "./utils.js";

type SlopeFeatures = Pick<
  FeatureValues,
  | "ma20_slope5"
  | "ma20_slope10"
  | "ma20_slope20"
  | "ma60_slope10"
  | "ma60_slope20"
  | "ma60_slope60"
  | "close_slope20"
  | "close_slope60"
>;

const slope = (
  current: number | null,
  previous: number | null,
  window: number,
): number | null => {
  const change = ratio(current, previous);
  return change === null ? null : finiteOrNull((change - 1) / window);
};

const indicatorSlope = (
  indicators: IndicatorPoint[],
  index: number,
  field: keyof IndicatorValues,
  window: number,
): number | null => {
  if (index < window) {
    return null;
  }
  return slope(
    indicatorValue(indicators[index]!.values, field),
    indicatorValue(indicators[index - window]!.values, field),
    window,
  );
};

export const calculateSlopeFeatures = (
  klines: FeatureKline[],
  indicators: IndicatorPoint[],
  index: number,
): SlopeFeatures => ({
  ma20_slope5: indicatorSlope(indicators, index, "sma20", 5),
  ma20_slope10: indicatorSlope(indicators, index, "sma20", 10),
  ma20_slope20: indicatorSlope(indicators, index, "sma20", 20),
  ma60_slope10: indicatorSlope(indicators, index, "sma60", 10),
  ma60_slope20: indicatorSlope(indicators, index, "sma60", 20),
  ma60_slope60: indicatorSlope(indicators, index, "sma60", 60),
  close_slope20:
    index < 20
      ? null
      : slope(
          klines[index]!.close,
          klines[index - 20]!.close,
          20,
        ),
  close_slope60:
    index < 60
      ? null
      : slope(
          klines[index]!.close,
          klines[index - 60]!.close,
          60,
        ),
});
