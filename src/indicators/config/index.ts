export const IndicatorConfig = {
  sma: [5, 10, 20, 60, 120],
  ema: [12, 20, 26, 60],
  macd: {
    fastPeriod: 12,
    slowPeriod: 26,
    signalPeriod: 9,
  },
  rsi: {
    period: 14,
  },
  roc: [20, 60],
  boll: {
    period: 20,
    stdDev: 2,
  },
  atr: {
    period: 14,
  },
  adx: {
    period: 14,
  },
  dmi: {
    period: 14,
  },
} as const;
