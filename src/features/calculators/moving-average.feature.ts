import type {
  FeatureKline,
  FeatureValues,
  MaStructure,
} from "../types/index.js";
import type { IndicatorPoint } from "../../indicators/index.js";
import { indicatorValue, relativeChange } from "./utils.js";

type MovingAverageFeatures = Pick<
  FeatureValues,
  | "ma5_ma20"
  | "ma10_ma20"
  | "ma20_ma60"
  | "ma60_ma120"
  | "ma20_ma60_ma120"
  | "ma_alignment"
>;

const getMaStructure = (
  ma20: number | null,
  ma60: number | null,
  ma120: number | null,
): MaStructure => {
  if (ma20 === null || ma60 === null || ma120 === null) {
    return "insufficient";
  }
  if (ma20 > ma60 && ma60 > ma120) {
    return "bullish";
  }
  if (ma20 < ma60 && ma60 < ma120) {
    return "bearish";
  }
  return "mixed";
};

const getAlignment = (
  values: Array<number | null>,
): boolean | null => {
  if (values.some((value) => value === null)) {
    return null;
  }
  return values[0]! > values[1]! &&
    values[1]! > values[2]! &&
    values[2]! > values[3]! &&
    values[3]! > values[4]!;
};

export const calculateMovingAverageFeatures = (
  _klines: FeatureKline[],
  indicators: IndicatorPoint[],
  index: number,
): MovingAverageFeatures => {
  const current = indicators[index]!.values;
  const ma5 = indicatorValue(current, "sma5");
  const ma10 = indicatorValue(current, "sma10");
  const ma20 = indicatorValue(current, "sma20");
  const ma60 = indicatorValue(current, "sma60");
  const ma120 = indicatorValue(current, "sma120");

  return {
    ma5_ma20: relativeChange(ma5, ma20),
    ma10_ma20: relativeChange(ma10, ma20),
    ma20_ma60: relativeChange(ma20, ma60),
    ma60_ma120: relativeChange(ma60, ma120),
    ma20_ma60_ma120: getMaStructure(ma20, ma60, ma120),
    ma_alignment: getAlignment([ma5, ma10, ma20, ma60, ma120]),
  };
};
