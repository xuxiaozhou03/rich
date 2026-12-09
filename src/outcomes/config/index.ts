export const OutcomeConfig = {
  windows: [5, 10, 20, 40, 60] as const,
  gains: [0.03, 0.05, 0.1] as const,
  drawdowns: [-0.03, -0.05, -0.1] as const,
  negativeMaxFavorable: 0.03,
  sustained: {
    20: {
      minimumReturn: 0.05,
      minimumAdverseExcursion: -0.05,
    },
    40: {
      minimumReturn: 0.08,
      minimumAdverseExcursion: -0.08,
    },
    60: {
      minimumReturn: 0.1,
      minimumAdverseExcursion: -0.1,
    },
  },
  overlap: {
    window20: 20,
    window60: 60,
  },
} as const;
