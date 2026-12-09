export interface IndicatorInput {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type KlinePeriod = "day" | "week" | "month";

export interface IndicatorValues {
  sma5: number | null;
  sma10: number | null;
  sma20: number | null;
  sma60: number | null;
  sma120: number | null;

  ema12: number | null;
  ema20: number | null;
  ema26: number | null;
  ema60: number | null;

  macdDIF: number | null;
  macdDEA: number | null;
  macdHistogram: number | null;

  rsi14: number | null;
  roc20: number | null;
  roc60: number | null;

  bollMiddle: number | null;
  bollUpper: number | null;
  bollLower: number | null;
  bollPercentB: number | null;
  bollWidth: number | null;

  atr14: number | null;

  plusDI: number | null;
  minusDI: number | null;
  dx: number | null;
  adx14: number | null;
}

export interface IndicatorPoint {
  date: string;
  values: IndicatorValues;
}

export interface CalculateIndicatorParams {
  klines: IndicatorInput[];
  period: KlinePeriod;
}

export interface IndicatorService {
  calculate(params: CalculateIndicatorParams): IndicatorPoint[];
}
