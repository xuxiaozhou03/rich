import type { FeatureKline, FeatureValues } from "../types/index.js";
import { finiteOrNull, mean, ratio } from "./utils.js";

type VolumeFeatures = Pick<
  FeatureValues,
  | "volume_ma5"
  | "volume_ma20"
  | "volume_ratio5"
  | "volume_ratio20"
  | "volume_change"
  | "amount_ma20"
>;

const volumeMean = (
  klines: FeatureKline[],
  index: number,
  window: number,
): number | null => {
  if (index + 1 < window) {
    return null;
  }
  return finiteOrNull(
    mean(
      klines
        .slice(index - window + 1, index + 1)
        .map((kline) => kline.volume),
    ),
  );
};

export const calculateVolumeFeatures = (
  klines: FeatureKline[],
  index: number,
): VolumeFeatures => {
  const currentVolume = klines[index]!.volume;
  const volumeMa5 = volumeMean(klines, index, 5);
  const volumeMa20 = volumeMean(klines, index, 20);
  const previousVolume = index > 0 ? klines[index - 1]!.volume : null;
  const volumeChangeRatio = ratio(
    currentVolume,
    previousVolume === null ? null : previousVolume,
  );

  let amountMa20: number | null = null;
  if (index + 1 >= 20) {
    const amounts = klines
      .slice(index - 19, index + 1)
      .map((kline) => kline.amount);
    if (amounts.every((amount) => amount !== null)) {
      amountMa20 = finiteOrNull(mean(amounts as number[]));
    }
  }

  return {
    volume_ma5: volumeMa5,
    volume_ma20: volumeMa20,
    volume_ratio5: ratio(currentVolume, volumeMa5),
    volume_ratio20: ratio(currentVolume, volumeMa20),
    volume_change:
      volumeChangeRatio === null ? null : volumeChangeRatio - 1,
    amount_ma20: amountMa20,
  };
};
