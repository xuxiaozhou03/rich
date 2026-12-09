import type { FeatureKline, FeatureValues } from "../types/index.js";
import type { IndicatorPoint } from "../../indicators/index.js";
import { indicatorValue, ratio } from "./utils.js";

type PricePositionFeatures = Pick<
  FeatureValues,
  | "close_ma5"
  | "close_ma20"
  | "close_ma60"
  | "close_ma120"
  | "high20_position"
  | "high60_position"
  | "low20_position"
  | "low60_position"
>;

const offsetFrom = (
  close: number,
  value: number | null,
): number | null => {
  const result = ratio(close, value);
  return result === null ? null : result - 1;
};

const highPosition = (
  klines: FeatureKline[],
  index: number,
  window: number,
): number | null => {
  if (index + 1 < window) {
    return null;
  }
  const highest = Math.max(
    ...klines
      .slice(index - window + 1, index + 1)
      .map((kline) => kline.high),
  );
  return offsetFrom(klines[index]!.close, highest);
};

const lowPosition = (
  klines: FeatureKline[],
  index: number,
  window: number,
): number | null => {
  if (index + 1 < window) {
    return null;
  }
  const lowest = Math.min(
    ...klines
      .slice(index - window + 1, index + 1)
      .map((kline) => kline.low),
  );
  return offsetFrom(klines[index]!.close, lowest);
};

export const calculatePricePositionFeatures = (
  klines: FeatureKline[],
  indicators: IndicatorPoint[],
  index: number,
): PricePositionFeatures => {
  const close = klines[index]!.close;
  const values = indicators[index]!.values;

  return {
    close_ma5: offsetFrom(close, indicatorValue(values, "sma5")),
    close_ma20: offsetFrom(close, indicatorValue(values, "sma20")),
    close_ma60: offsetFrom(close, indicatorValue(values, "sma60")),
    close_ma120: offsetFrom(close, indicatorValue(values, "sma120")),
    high20_position: highPosition(klines, index, 20),
    high60_position: highPosition(klines, index, 60),
    low20_position: lowPosition(klines, index, 20),
    low60_position: lowPosition(klines, index, 60),
  };
};
