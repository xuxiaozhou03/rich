import type { OutcomeKline } from "../types/index.js";

export const calculateFutureReturn = (
  basePrice: number,
  windowRows: OutcomeKline[],
): number => windowRows.at(-1)!.close / basePrice - 1;
