import {
  ADX,
  ATR,
  BollingerBands,
  BollingerBandsWidth,
  DX,
  EMA,
  MACD,
  PercentB,
  ROC,
  RSI,
  SMA,
  type HighLowClose,
  type MACDResult,
} from "trading-signals";
import { IndicatorConfig } from "../config/index.js";
import type { IndicatorInput, IndicatorValues } from "../types/index.js";

interface LibraryIndicator<Input, Output> {
  readonly isStable: boolean;
  add(input: Input): Output | null;
  getResult(): Output | null;
}

const readStableResult = <Input, Output>(
  indicator: LibraryIndicator<Input, Output>,
  input: Input,
): Output | null => {
  const result = indicator.add(input);
  if (!indicator.isStable) {
    return null;
  }
  return result ?? indicator.getResult();
};

const finiteOrNull = (value: number | null | undefined): number | null =>
  value === null || value === undefined || !Number.isFinite(value)
    ? null
    : value;

const macdToValues = (
  result: MACDResult | null,
): Pick<IndicatorValues, "macdDIF" | "macdDEA" | "macdHistogram"> => ({
  macdDIF: finiteOrNull(result?.macd),
  macdDEA: finiteOrNull(result?.signal),
  macdHistogram: finiteOrNull(result?.histogram),
});

export class TradingSignalsAdapter {
  calculate(klines: IndicatorInput[]): IndicatorValues[] {
    const [sma5Period, sma10Period, sma20Period, sma60Period, sma120Period] =
      IndicatorConfig.sma;
    const [ema12Period, ema20Period, ema26Period, ema60Period] =
      IndicatorConfig.ema;
    const [roc20Period, roc60Period] = IndicatorConfig.roc;

    const sma5 = new SMA(sma5Period);
    const sma10 = new SMA(sma10Period);
    const sma20 = new SMA(sma20Period);
    const sma60 = new SMA(sma60Period);
    const sma120 = new SMA(sma120Period);

    const ema12 = new EMA(ema12Period);
    const ema20 = new EMA(ema20Period);
    const ema26 = new EMA(ema26Period);
    const ema60 = new EMA(ema60Period);

    const macd = new MACD(
      new EMA(IndicatorConfig.macd.fastPeriod),
      new EMA(IndicatorConfig.macd.slowPeriod),
      new EMA(IndicatorConfig.macd.signalPeriod),
    );
    const rsi14 = new RSI(IndicatorConfig.rsi.period);
    const roc20 = new ROC(roc20Period);
    const roc60 = new ROC(roc60Period);

    const bollingerBands = new BollingerBands(
      IndicatorConfig.boll.period,
      IndicatorConfig.boll.stdDev,
    );
    const bollingerWidth = new BollingerBandsWidth(bollingerBands);
    const percentB = new PercentB({
      interval: IndicatorConfig.boll.period,
      deviationMultiplier: IndicatorConfig.boll.stdDev,
    });
    const atr14 = new ATR(IndicatorConfig.atr.period);
    const dmi14 = new DX(IndicatorConfig.dmi.period);
    const adx14 = new ADX(IndicatorConfig.adx.period);

    return klines.map((kline) => {
      const candle: HighLowClose = {
        high: kline.high,
        low: kline.low,
        close: kline.close,
      };
      const macdResult = readStableResult(macd, kline.close);
      const width = readStableResult(bollingerWidth, kline.close);
      const bands = bollingerBands.isStable
        ? bollingerBands.getResult()
        : null;
      const dx = readStableResult(dmi14, candle);
      readStableResult(adx14, candle);

      return {
        sma5: finiteOrNull(readStableResult(sma5, kline.close)),
        sma10: finiteOrNull(readStableResult(sma10, kline.close)),
        sma20: finiteOrNull(readStableResult(sma20, kline.close)),
        sma60: finiteOrNull(readStableResult(sma60, kline.close)),
        sma120: finiteOrNull(readStableResult(sma120, kline.close)),

        ema12: finiteOrNull(readStableResult(ema12, kline.close)),
        ema20: finiteOrNull(readStableResult(ema20, kline.close)),
        ema26: finiteOrNull(readStableResult(ema26, kline.close)),
        ema60: finiteOrNull(readStableResult(ema60, kline.close)),

        ...macdToValues(macdResult),

        rsi14: finiteOrNull(readStableResult(rsi14, kline.close)),
        roc20: finiteOrNull(readStableResult(roc20, kline.close)),
        roc60: finiteOrNull(readStableResult(roc60, kline.close)),

        bollMiddle: finiteOrNull(bands?.middle),
        bollUpper: finiteOrNull(bands?.upper),
        bollLower: finiteOrNull(bands?.lower),
        bollPercentB: finiteOrNull(
          readStableResult(percentB, kline.close),
        ),
        bollWidth: finiteOrNull(width),

        atr14: finiteOrNull(readStableResult(atr14, candle)),

        plusDI: finiteOrNull(dmi14.pdi),
        minusDI: finiteOrNull(dmi14.mdi),
        dx: finiteOrNull(dx),
        adx14: finiteOrNull(adx14.getResult()),
      };
    });
  }
}
