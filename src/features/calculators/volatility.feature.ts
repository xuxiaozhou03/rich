import type { FeatureKline, FeatureValues } from "../types/index.js";
import type { IndicatorPoint } from "../../indicators/index.js";
import {
  finiteOrNull,
  indicatorValue,
  populationStandardDeviation,
  ratio,
} from "./utils.js";

type VolatilityFeatures = Pick<
  FeatureValues,
  | "atr14_ratio"
  | "boll_width"
  | "boll_width_change20"
  | "volatility20"
  | "volatility60"
  | "volatility_ratio"
>;

const volatility = (
  klines: FeatureKline[],
  index: number,
  window: number,
): number | null => {
  if (index < window) {
    return null;
  }

  const returns: number[] = [];
  const start = index - window + 1;
  for (let currentIndex = start; currentIndex <= index; currentIndex += 1) {
    const currentClose = klines[currentIndex]!.close;
    const previousClose = klines[currentIndex - 1]!.close;
    const change = ratio(currentClose, previousClose);
    if (change === null) {
      return null;
    }
    returns.push(change - 1);
  }
  return finiteOrNull(populationStandardDeviation(returns));
};

export const calculateVolatilityFeatures = (
  klines: FeatureKline[],
  indicators: IndicatorPoint[],
  index: number,
): VolatilityFeatures => {
  const values = indicators[index]!.values;
  const close = klines[index]!.close;
  const bollWidth = indicatorValue(values, "bollWidth");
  const previousBollWidth =
    index >= 20
      ? indicatorValue(indicators[index - 20]!.values, "bollWidth")
      : null;
  const change = ratio(bollWidth, previousBollWidth);
  const volatility20 = volatility(klines, index, 20);
  const volatility60 = volatility(klines, index, 60);

  return {
    atr14_ratio: ratio(indicatorValue(values, "atr14"), close),
    boll_width: bollWidth,
    boll_width_change20: change === null ? null : change - 1,
    volatility20,
    volatility60,
    volatility_ratio: ratio(volatility20, volatility60),
  };
};
