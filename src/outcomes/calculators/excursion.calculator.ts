import type { OutcomeKline } from "../types/index.js";

export interface ExcursionResult {
  maxFavorableExcursion: number;
  maxAdverseExcursion: number;
  maxHighDay: number;
  minLowDay: number;
}

export const calculateExcursions = (
  basePrice: number,
  windowRows: OutcomeKline[],
): ExcursionResult => {
  let highest = Number.NEGATIVE_INFINITY;
  let lowest = Number.POSITIVE_INFINITY;
  let maxHighDay = 0;
  let minLowDay = 0;

  windowRows.forEach((row, index) => {
    if (row.high > highest) {
      highest = row.high;
      maxHighDay = index + 1;
    }
    if (row.low < lowest) {
      lowest = row.low;
      minLowDay = index + 1;
    }
  });

  return {
    maxFavorableExcursion: highest / basePrice - 1,
    maxAdverseExcursion: lowest / basePrice - 1,
    maxHighDay,
    minLowDay,
  };
};
