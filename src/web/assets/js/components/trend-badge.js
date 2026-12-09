const labels = {
  strong_bullish: "强势上涨",
  bullish: "温和上涨",
  sideways: "震荡",
  bearish: "温和下降",
  strong_bearish: "强势下降",
  insufficient: "数据不足",
};

export const TrendBadge = {
  props: {
    direction: { type: String, default: "insufficient" },
    compact: { type: Boolean, default: false },
  },
  computed: {
    label() {
      return labels[this.direction] || this.direction;
    },
  },
  template: `
    <span class="trend-badge" :class="['trend-' + direction, { compact }]">
      <span class="trend-dot"></span>{{ label }}
    </span>
  `,
};

export const trendLabel = (direction) => labels[direction] || direction || "-";
