export const FeatureConfig = {
  movingAverage: [5, 10, 20, 60, 120],
  slopeWindows: [5, 10, 20, 60],
  pricePositionWindows: [20, 60],
  volatilityWindows: [20, 60],
  volumeWindows: [5, 20],
  returnWindows: [5, 10, 20, 60],
  drawdownWindows: [20, 60],
  bollWidthChangeWindow: 20,
  amountAverageWindow: 20,
} as const;
