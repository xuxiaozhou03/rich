import type { IndicatorValues } from "../../indicators/index.js";

export const finiteOrNull = (
  value: number | null | undefined,
): number | null =>
  value === null || value === undefined || !Number.isFinite(value)
    ? null
    : value;

export const ratio = (
  numerator: number | null | undefined,
  denominator: number | null | undefined,
): number | null => {
  if (
    numerator === null ||
    numerator === undefined ||
    denominator === null ||
    denominator === undefined ||
    denominator === 0 ||
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator)
  ) {
    return null;
  }
  return finiteOrNull(numerator / denominator);
};

export const relativeChange = (
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null => {
  const result = ratio(current, previous);
  return result === null ? null : result - 1;
};

export const indicatorValue = (
  values: IndicatorValues,
  field: keyof IndicatorValues,
): number | null => finiteOrNull(values[field]);

export const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export const populationStandardDeviation = (values: number[]): number => {
  const average = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    values.length;
  return Math.sqrt(variance);
};
