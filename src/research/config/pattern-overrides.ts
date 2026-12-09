import {
  PatternConfig,
  type PatternConfigType,
} from "../../patterns/index.js";

const cloneConfig = (): Record<string, unknown> =>
  structuredClone(PatternConfig) as unknown as Record<string, unknown>;

const setPath = (
  target: Record<string, unknown>,
  path: string[],
  value: number | string | boolean,
): void => {
  let current = target;
  for (const segment of path.slice(0, -1)) {
    const next = current[segment];
    if (!next || typeof next !== "object" || Array.isArray(next)) {
      throw new Error(`参数路径不存在: ${path.join(".")}`);
    }
    current = next as Record<string, unknown>;
  }
  const leaf = path.at(-1)!;
  if (!(leaf in current)) {
    throw new Error(`参数路径不存在: ${path.join(".")}`);
  }
  current[leaf] = value;
};

export const applyPatternOverrides = (
  patternId: string,
  overrides: Record<string, number | string | boolean>,
): PatternConfigType => {
  const target = cloneConfig();
  const patternSections: Record<string, string> = {
    MA_CONVERGENCE_BREAKOUT: "maConvergence",
    RANGE_VOLUME_BREAKOUT: "rangeBreakout",
    BULLISH_LOW_VOLUME_PULLBACK: "lowVolumePullback",
    PULLBACK_TREND_RECOVERY: "pullbackRecovery",
    VOLATILITY_CONTRACTION_EXPANSION: "volatilityExpansion",
    MULTI_PERIOD_BULLISH_ALIGNMENT: "multiPeriodBullishAlignment",
  };

  for (const [key, value] of Object.entries(overrides)) {
    if (key.includes(".")) {
      setPath(target, key.split("."), value);
      continue;
    }
    setPath(
      target,
      ["patterns", patternSections[patternId] ?? patternId, key],
      value,
    );
  }
  return target as unknown as PatternConfigType;
};
