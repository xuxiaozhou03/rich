import type { OutcomeKline } from "../types/index.js";

export const calculatePositiveDuration = (
  basePrice: number,
  windowRows: OutcomeKline[],
): { positiveDays: number; positiveDayRatio: number } => {
  const positiveDays = windowRows.filter(
    (row) => row.close > basePrice,
  ).length;
  return {
    positiveDays,
    positiveDayRatio: positiveDays / windowRows.length,
  };
};

export const calculateThresholdReach = (
  basePrice: number,
  windowRows: OutcomeKline[],
  threshold: number,
): { reached: boolean; days: number | null } => {
  const index = windowRows.findIndex(
    (row) => row.high / basePrice - 1 >= threshold - 1e-12,
  );
  return index >= 0
    ? { reached: true, days: index + 1 }
    : { reached: false, days: null };
};
