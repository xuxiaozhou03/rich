import { trendLabel } from "./trend-badge.js";
import { formatPercent } from "../api.js";
import { periodLabel, statusLabel } from "../labels.js";

const patternLabels = {
  MA_CONVERGENCE_BREAKOUT: "均线收敛突破",
  RANGE_VOLUME_BREAKOUT: "震荡放量突破",
  BULLISH_LOW_VOLUME_PULLBACK: "上涨缩量回调",
  PULLBACK_TREND_RECOVERY: "回调趋势恢复",
  VOLATILITY_CONTRACTION_EXPANSION: "波动率收缩扩张",
  MULTI_PERIOD_BULLISH_ALIGNMENT: "多周期趋势共振",
};

export const PatternList = {
  props: {
    events: { type: Array, default: () => [] },
    compact: { type: Boolean, default: false },
  },
  emits: ["select"],
  setup() {
    return { patternLabels, formatPercent, trendLabel, periodLabel, statusLabel };
  },
  template: `
    <div v-if="events.length === 0" class="empty-state">暂无形态事件</div>
    <div v-else class="pattern-list">
      <button
        v-for="event in events"
        :key="event.id"
        class="pattern-item"
        @click="$emit('select', event)"
      >
        <div class="pattern-item-main">
          <strong>{{ patternLabels[event.patternId] || event.patternId }}</strong>
          <span class="status-pill" :class="event.status">{{ statusLabel(event.status) }}</span>
        </div>
        <div class="pattern-meta">
          <span>{{ event.triggerDate }}</span>
          <span>{{ periodLabel(event.period) }}</span>
          <span v-if="!compact">{{ event.conditions.length }} 项触发条件</span>
        </div>
      </button>
    </div>
  `,
};

export const patternName = (id) => patternLabels[id] || id;
