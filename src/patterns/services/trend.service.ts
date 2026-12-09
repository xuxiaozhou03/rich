import {
  PatternConfig,
  type PatternConfigType,
  type PatternServiceOptions,
} from "../config/index.js";
import type {
  IdentifyTrendParams,
  TrendDirection,
  TrendPhase,
  TrendServiceContract,
  TrendSnapshot,
  TrendState,
  TrendStateValues,
} from "../types/index.js";
import type { KlinePeriod } from "../../indicators/index.js";
import {
  finite,
  PatternInputError,
  validateAlignedSeries,
} from "./alignment.js";

const isBullish = (direction: TrendDirection): boolean =>
  direction === "bullish" || direction === "strong_bullish";

const trendValuesAt = (
  params: IdentifyTrendParams,
  index: number,
): TrendStateValues => {
  const indicators = params.indicators[index]!.values;
  const features = params.features[index]!.values;
  return {
    ma20: indicators.sma20,
    ma60: indicators.sma60,
    ma120: indicators.sma120,
    adx14: indicators.adx14,
    plusDI: indicators.plusDI,
    minusDI: indicators.minusDI,
    ma20Slope10: features.ma20_slope10,
    ma60Slope10: features.ma60_slope10,
  };
};

export const identifyDirection = (
  values: TrendStateValues,
  config: PatternConfigType = PatternConfig,
): TrendDirection => {
  const {
    ma20,
    ma60,
    ma120,
    adx14,
    plusDI,
    minusDI,
    ma20Slope10,
    ma60Slope10,
  } = values;
  if (
    !finite(ma20) ||
    !finite(ma60) ||
    !finite(ma120) ||
    !finite(adx14) ||
    !finite(plusDI) ||
    !finite(minusDI) ||
    !finite(ma20Slope10) ||
    !finite(ma60Slope10)
  ) {
    return "insufficient";
  }

  const strongBullish =
    ma20 > ma60 &&
    ma60 > ma120 &&
    ma20Slope10 > 0 &&
    ma60Slope10 > 0 &&
    adx14 >= config.trend.adxStrongThreshold &&
    plusDI > minusDI;
  if (strongBullish) {
    return "strong_bullish";
  }

  const strongBearish =
    ma20 < ma60 &&
    ma60 < ma120 &&
    ma20Slope10 < 0 &&
    ma60Slope10 < 0 &&
    adx14 >= config.trend.adxStrongThreshold &&
    minusDI > plusDI;
  if (strongBearish) {
    return "strong_bearish";
  }

  if (ma20 > ma60 && ma20Slope10 > 0) {
    return "bullish";
  }
  if (ma20 < ma60 && ma20Slope10 < 0) {
    return "bearish";
  }
  return "sideways";
};

const identifyPhase = (
  params: IdentifyTrendParams,
  index: number,
  direction: TrendDirection,
  values: TrendStateValues,
  states: TrendState[],
  config: PatternConfigType,
): TrendPhase => {
  const previousState = states[index - 1];
  if (direction === "insufficient" || !previousState) {
    return "insufficient";
  }
  if (index < config.phase.pullbackLookbackWeeks) {
    return "insufficient";
  }

  const current = params.klines[index]!;
  const previousKline = params.klines[index - 1]!;
  const comparisonIndex = index - config.trend.slopeComparisonPeriod;
  const previousSlope = params.features[comparisonIndex]!.values.ma20_slope10;
  const previousAdx = params.indicators[comparisonIndex]!.values.adx14;
  const priorTwenty = params.klines.slice(index - 20, index);
  const recentStates = states.slice(index - 20, index);
  const highestPriorClose = Math.max(
    ...priorTwenty.map((kline) => kline.close),
  );
  const highestPriorHigh = Math.max(
    ...priorTwenty.map((kline) => kline.high),
  );

  if (
    isBullish(previousState.direction) &&
    finite(values.ma20) &&
    finite(values.ma60) &&
    values.ma20 < values.ma60 &&
    finite(values.ma20Slope10) &&
    values.ma20Slope10 < 0
  ) {
    return "ending";
  }

  if (
    !isBullish(previousState.direction) &&
    finite(values.ma20) &&
    finite(values.ma60) &&
    values.ma20 > values.ma60 &&
    finite(values.ma20Slope10) &&
    values.ma20Slope10 > 0 &&
    current.close > values.ma20 &&
    current.close > highestPriorHigh
  ) {
    return "starting";
  }

  const drawdown = 1 - current.close / highestPriorClose;
  if (
    isBullish(direction) &&
    finite(values.ma60) &&
    current.close < previousKline.close &&
    current.close > values.ma60 &&
    drawdown >= config.phase.pullbackThreshold
  ) {
    return "pullback";
  }

  if (
    recentStates.some((state) => state.phase === "pullback") &&
    finite(values.ma20) &&
    current.close > values.ma20 &&
    current.close > previousKline.close &&
    finite(values.ma20Slope10) &&
    values.ma20Slope10 > 0
  ) {
    return "recovering";
  }

  if (
    isBullish(direction) &&
    finite(values.ma20) &&
    finite(values.ma20Slope10) &&
    finite(previousSlope) &&
    finite(values.adx14) &&
    values.ma20Slope10 > 0 &&
    values.ma20Slope10 > previousSlope &&
    current.close > values.ma20 &&
    values.adx14 >= config.trend.adxAccelerationThreshold
  ) {
    return "accelerating";
  }

  if (
    isBullish(previousState.direction) &&
    finite(values.ma20) &&
    finite(values.adx14) &&
    finite(previousAdx) &&
    current.close < values.ma20 &&
    values.adx14 < previousAdx
  ) {
    return "weakening";
  }

  if (!finite(previousSlope) || !finite(previousAdx)) {
    return "insufficient";
  }

  return direction === "sideways" ? "sideways" : "ongoing";
};

export class TrendService implements TrendServiceContract {
  private readonly config: PatternConfigType;

  constructor(options: PatternServiceOptions = { config: PatternConfig }) {
    this.config = options.config;
  }

  identify(params: IdentifyTrendParams): TrendState[] {
    return this.identifyForPeriod(params, "week");
  }

  identifyForPeriod(
    params: IdentifyTrendParams,
    period: KlinePeriod,
  ): TrendState[] {
    if (!params.code || params.code.trim() === "") {
      throw new PatternInputError("ETF 代码不能为空");
    }
    validateAlignedSeries(
      "周 K",
      params.klines,
      params.indicators,
      params.features,
    );

    const states: TrendState[] = [];
    for (let index = 0; index < params.klines.length; index += 1) {
      const values = trendValuesAt(params, index);
      const direction = identifyDirection(values, this.config);
      states.push({
        code: params.code,
        date: params.klines[index]!.date,
        direction,
        phase: "insufficient",
        period,
        values,
      });
    }
    for (let index = 0; index < states.length; index += 1) {
      const state = states[index]!;
      state.phase = identifyPhase(
        params,
        index,
        state.direction,
        state.values,
        states,
        this.config,
      );
    }
    return states;
  }

  identifyDirections(
    params: IdentifyTrendParams,
    period: Exclude<IdentifyTrendParams["features"][number]["period"], "day">,
  ): TrendSnapshot[] {
    const states = this.identifyForPeriod(params, period);
    return states.map((state) => ({
      code: state.code,
      date: state.date,
      direction: state.direction,
      period,
    }));
  }
}

export const trendService = new TrendService();
