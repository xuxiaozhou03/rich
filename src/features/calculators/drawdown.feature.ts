import type { FeatureKline, FeatureValues } from "../types/index.js";
import { ratio } from "./utils.js";

type DrawdownFeatures = Pick<
  FeatureValues,
  | "return5"
  | "return10"
  | "return20"
  | "return60"
  | "drawdown20"
  | "drawdown60"
  | "max_return20"
  | "max_return60"
>;

const priceReturn = (
  klines: FeatureKline[],
  index: number,
  window: number,
): number | null => {
  if (index < window) {
    return null;
  }
  const change = ratio(
    klines[index]!.close,
    klines[index - window]!.close,
  );
  return change === null ? null : change - 1;
};

const drawdown = (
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
      .map((kline) => kline.close),
  );
  const change = ratio(klines[index]!.close, highest);
  return change === null ? null : change - 1;
};

const maximumReturn = (
  klines: FeatureKline[],
  index: number,
  window: number,
): number | null => {
  if (index < window) {
    return null;
  }
  const highest = Math.max(
    ...klines
      .slice(index - window + 1, index + 1)
      .map((kline) => kline.high),
  );
  const change = ratio(highest, klines[index - window]!.close);
  return change === null ? null : change - 1;
};

export const calculateDrawdownFeatures = (
  klines: FeatureKline[],
  index: number,
): DrawdownFeatures => ({
  return5: priceReturn(klines, index, 5),
  return10: priceReturn(klines, index, 10),
  return20: priceReturn(klines, index, 20),
  return60: priceReturn(klines, index, 60),
  drawdown20: drawdown(klines, index, 20),
  drawdown60: drawdown(klines, index, 60),
  max_return20: maximumReturn(klines, index, 20),
  max_return60: maximumReturn(klines, index, 60),
});
