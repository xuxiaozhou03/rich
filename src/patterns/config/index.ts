export const PatternConfig = {
  trend: {
    adxStrongThreshold: 25,
    adxAccelerationThreshold: 20,
    slopeComparisonPeriod: 10,
  },

  phase: {
    pullbackThreshold: 0.03,
    pullbackLookbackWeeks: 20,
  },

  patterns: {
    maConvergence: {
      period: 20,
      maxDeviation: 0.03,
    },

    rangeBreakout: {
      period: 20,
      maxRangeWidth: 0.15,
      volumeRatio: 1.5,
    },

    lowVolumePullback: {
      pullbackDays: 5,
      minimumDownDays: 3,
      volumeRatio: 0.8,
      maxDrawdown: 0.1,
    },

    pullbackRecovery: {
      lookbackDays: 20,
      volumePeriod: 5,
    },

    volatilityExpansion: {
      bollPeriod: 60,
      bollQuantile: 0.2,
      quantileMethod: "linear",
      excludeCurrentValue: true,
      breakoutPeriod: 20,
      volumePeriod: 20,
    },

    eventExpiry: {
      dailyFailures: 5,
      weeklyFailures: 2,
    },
  },
} as const;

export type PatternConfig = typeof PatternConfig;
export type PatternConfigType = PatternConfig;

export interface PatternServiceOptions {
  config: PatternConfigType;
  now?: () => Date;
}
