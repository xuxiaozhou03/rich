import type {
  PatternActual,
  PatternCondition,
} from "../types/index.js";

export const condition = (
  key: string,
  passed: boolean,
  actual: PatternActual,
  expected: string,
): PatternCondition => ({ key, passed, actual, expected });

export const allPassed = (conditions: PatternCondition[]): boolean =>
  conditions.every((item) => item.passed);
