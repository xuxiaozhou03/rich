import type {
  IndicatorInput,
  IndicatorPoint,
  KlinePeriod,
} from "../../indicators/index.js";

export interface FeatureKline extends IndicatorInput {
  amount: number | null;
}

export type MaStructure =
  | "bullish"
  | "bearish"
  | "mixed"
  | "insufficient";

export type FeatureValue = number | boolean | string | null;

export interface FeatureValues {
  ma5_ma20: number | null;
  ma10_ma20: number | null;
  ma20_ma60: number | null;
  ma60_ma120: number | null;
  ma20_ma60_ma120: MaStructure;
  ma_alignment: boolean | null;

  ma20_slope5: number | null;
  ma20_slope10: number | null;
  ma20_slope20: number | null;
  ma60_slope10: number | null;
  ma60_slope20: number | null;
  ma60_slope60: number | null;
  close_slope20: number | null;
  close_slope60: number | null;

  close_ma5: number | null;
  close_ma20: number | null;
  close_ma60: number | null;
  close_ma120: number | null;
  high20_position: number | null;
  high60_position: number | null;
  low20_position: number | null;
  low60_position: number | null;

  atr14_ratio: number | null;
  boll_width: number | null;
  boll_width_change20: number | null;
  volatility20: number | null;
  volatility60: number | null;
  volatility_ratio: number | null;

  volume_ma5: number | null;
  volume_ma20: number | null;
  volume_ratio5: number | null;
  volume_ratio20: number | null;
  volume_change: number | null;
  amount_ma20: number | null;

  return5: number | null;
  return10: number | null;
  return20: number | null;
  return60: number | null;
  drawdown20: number | null;
  drawdown60: number | null;
  max_return20: number | null;
  max_return60: number | null;
}

export interface FeaturePoint {
  code: string;
  period: KlinePeriod;
  date: string;
  values: FeatureValues;
}

export interface CalculateFeatureParams {
  code: string;
  period: KlinePeriod;
  klines: FeatureKline[];
  indicators: IndicatorPoint[];
}

export interface FeatureService {
  calculate(params: CalculateFeatureParams): FeaturePoint[];
}
