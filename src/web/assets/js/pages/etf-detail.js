import {
  api,
  formatNumber,
  formatPercent,
  formatScale,
} from "../api.js";
import { patternName } from "../components/pattern-list.js";
import { trendLabel } from "../components/trend-badge.js";
import {
  conditionActualLabel,
  conditionLabel,
  expectedLabel,
  featureLabel,
  featureValueLabel,
  outcomeLabel,
  periodLabel,
  phaseLabel,
  statusLabel,
} from "../labels.js";

const overlays = [
  ["sma5", "SMA5"],
  ["sma20", "SMA20"],
  ["sma60", "SMA60"],
  ["sma120", "SMA120"],
  ["ema12", "EMA12"],
  ["ema60", "EMA60"],
  ["bollMiddle", "BOLL 中轨"],
  ["bollUpper", "BOLL 上轨"],
  ["bollLower", "BOLL 下轨"],
];

const featureGroups = [
  {
    title: "均线结构",
    fields: ["ma20_ma60", "ma60_ma120", "ma20_ma60_ma120", "ma_alignment"],
  },
  {
    title: "趋势斜率",
    fields: ["ma20_slope10", "ma60_slope10", "close_slope20", "close_slope60"],
  },
  {
    title: "价格位置",
    fields: ["close_ma20", "close_ma60", "high20_position", "low20_position"],
  },
  {
    title: "波动率",
    fields: ["atr14_ratio", "boll_width", "volatility20", "volatility60"],
  },
  {
    title: "成交量",
    fields: ["volume_ratio5", "volume_ratio20", "volume_change", "amount_ma20"],
  },
  {
    title: "回撤与涨跌",
    fields: ["return5", "return20", "drawdown20", "max_return20"],
  },
];

const metricLabels = {
  futureReturn: "未来收益",
  maxFavorableExcursion: "MFE",
  maxAdverseExcursion: "MAE",
  positiveDayRatio: "上涨日占比",
  gain3Days: "3% 触达日",
  gain5Days: "5% 触达日",
  gain10Days: "10% 触达日",
};

export const EtfDetailPage = {
  props: { params: { type: Object, required: true } },
  setup(props) {
    const loading = Vue.ref(true);
    const error = Vue.ref("");
    const detail = Vue.ref(null);
    const period = Vue.ref("day");
    const klines = Vue.ref([]);
    const indicators = Vue.ref([]);
    const features = Vue.ref([]);
    const patterns = Vue.ref([]);
    const selectedOverlays = Vue.ref(["sma20", "sma60", "sma120"]);
    const selectedPattern = Vue.ref(null);
    const indicatorGroup = Vue.ref("MACD");

    const loadSeries = async () => {
      try {
        const [chartRows, indicatorRows, featureRows] = await Promise.all([
          api.get(`/monitor/etfs/${props.params.code}/klines`, {
            period: period.value,
          }),
          api.get(`/monitor/etfs/${props.params.code}/indicators`, {
            period: period.value,
          }),
          api.get(`/monitor/etfs/${props.params.code}/features`, {
            period: period.value,
          }),
        ]);
        klines.value = chartRows;
        indicators.value = indicatorRows;
        features.value = featureRows;
      } catch (caught) {
        error.value = caught.message;
      }
    };

    const load = async () => {
      loading.value = true;
      error.value = "";
      try {
        const [detailData, patternData] = await Promise.all([
          api.get(`/monitor/etfs/${props.params.code}`),
          api.get(`/monitor/etfs/${props.params.code}/patterns`, {
            pageSize: 100,
          }),
        ]);
        detail.value = detailData;
        patterns.value = patternData.items;
        await loadSeries();
      } catch (caught) {
        error.value = caught.message;
      } finally {
        loading.value = false;
      }
    };

    const setPeriod = async (value) => {
      period.value = value;
      await loadSeries();
    };

    const openPattern = async (event) => {
      try {
        selectedPattern.value = await api.get(`/monitor/patterns/${event.id}`);
      } catch (caught) {
        error.value = caught.message;
      }
    };

    const latestFeature = Vue.computed(() => features.value.at(-1)?.values || {});
    const trendCards = Vue.computed(() => {
      if (!detail.value) return [];
      return [
        ["日 K", detail.value.dailyTrend],
        ["周 K", detail.value.weeklyTrend],
        ["月 K", detail.value.monthlyTrend],
      ];
    });
    Vue.onMounted(load);
    return {
      loading,
      error,
      detail,
      period,
      klines,
      indicators,
      features,
      patterns,
      overlays,
      selectedOverlays,
      selectedPattern,
      indicatorGroup,
      latestFeature,
      trendCards,
      featureGroups,
      metricLabels,
      setPeriod,
      openPattern,
      load,
      formatNumber,
      formatPercent,
      formatScale,
      patternName,
      trendLabel,
      phaseLabel,
      statusLabel,
      periodLabel,
      outcomeLabel,
      featureLabel,
      conditionLabel,
      expectedLabel,
      conditionActualLabel,
      featureValueLabel,
    };
  },
  template: `
    <section class="page">
      <div v-if="loading" class="panel loading-panel"><div class="spinner"></div>正在加载 ETF 分析...</div>
      <div v-else-if="error && !detail" class="panel error-state"><strong>无法加载 ETF</strong><p>{{ error }}</p><button class="btn" @click="load">重试</button></div>
      <template v-else-if="detail">
        <div class="page-heading detail-heading">
          <div>
            <p class="eyebrow">{{ detail.etf.category }} · {{ detail.etf.code }}</p>
            <h1>{{ detail.etf.name }}</h1>
            <p class="page-subtitle">{{ detail.etf.indexName }} · {{ detail.etf.indexCode }}</p>
          </div>
          <div class="quote-block"><strong>{{ formatNumber(detail.latestClose, 3) }}</strong><span>{{ detail.latestDate }} 收盘</span></div>
        </div>

        <div class="detail-meta panel">
          <div><span>基金规模</span><strong>{{ formatScale(detail.etf.scale) }}</strong></div>
          <div><span>溢价率</span><strong>{{ formatPercent(detail.etf.premiumRate ? detail.etf.premiumRate / 100 : null) }}</strong></div>
          <div><span>跟踪指数</span><strong>{{ detail.etf.indexName }}</strong></div>
          <div><span>数据周期</span><strong>{{ period === 'day' ? '日 K' : period === 'week' ? '周 K' : '月 K' }}</strong></div>
        </div>

        <div class="trend-card-grid">
          <div v-for="[label, state] in trendCards" :key="label" class="trend-card panel">
            <span>{{ label }}</span>
            <trend-badge :direction="state?.direction" />
            <p>{{ phaseLabel(state?.phase || 'insufficient') }}</p>
            <small>{{ state?.date || '暂无趋势状态' }}</small>
          </div>
        </div>

        <div class="panel chart-panel">
          <div class="panel-heading">
            <div><h2>多周期行情</h2><p>前复权价格 · 当前未完成周期实时聚合</p></div>
            <div class="segmented"><button :class="{ active: period === 'day' }" @click="setPeriod('day')">日</button><button :class="{ active: period === 'week' }" @click="setPeriod('week')">周</button><button :class="{ active: period === 'month' }" @click="setPeriod('month')">月</button></div>
          </div>
          <div class="overlay-controls">
            <label v-for="[key, label] in overlays" :key="key"><input type="checkbox" :value="key" v-model="selectedOverlays" /> {{ label }}</label>
          </div>
          <div v-if="klines.length === 0" class="empty-state">暂无行情数据</div>
          <kline-chart v-else :klines="klines" :indicators="indicators" :overlays="selectedOverlays" />
        </div>

        <div class="panel chart-panel">
          <div class="panel-heading"><div><h2>副图指标</h2><p>指标由指标引擎统一计算</p></div><div class="segmented"><button v-for="group in ['MACD','RSI','ROC','ATR','ADX','DMI']" :key="group" :class="{ active: indicatorGroup === group }" @click="indicatorGroup = group">{{ group }}</button></div></div>
          <indicator-chart :indicators="indicators" :group="indicatorGroup" />
        </div>

        <div class="panel">
          <div class="panel-heading"><div><h2>技术特征</h2><p>最新 {{ periodLabel(period) }}特征快照</p></div></div>
          <div class="feature-grid">
            <div v-for="group in featureGroups" :key="group.title" class="feature-card">
              <h3>{{ group.title }}</h3>
              <div v-for="field in group.fields" :key="field" class="feature-row"><span>{{ featureLabel(field) }}</span><strong>{{ typeof latestFeature[field] === 'number' ? formatNumber(latestFeature[field], 5) : featureValueLabel(latestFeature[field]) }}</strong></div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-heading"><div><h2>形态事件</h2><p>按触发日期倒序，点击查看完整触发依据</p></div></div>
          <pattern-list :events="patterns" @select="openPattern" />
        </div>

        <div v-if="selectedPattern" class="drawer-backdrop" @click.self="selectedPattern = null">
          <aside class="drawer panel">
            <button class="drawer-close" @click="selectedPattern = null">×</button>
            <p class="eyebrow">形态事件</p>
            <h2>{{ patternName(selectedPattern.event.patternId) }}</h2>
            <div class="detail-meta"><div><span>触发日期</span><strong>{{ selectedPattern.event.triggerDate }}</strong></div><div><span>状态</span><strong>{{ statusLabel(selectedPattern.event.status) }}</strong></div><div><span>周期</span><strong>{{ periodLabel(selectedPattern.event.period) }}</strong></div><div><span>触发趋势</span><strong>{{ trendLabel(selectedPattern.trend?.direction || 'insufficient') }}</strong></div></div>
            <h3>触发依据</h3>
            <div class="condition-list"><div v-for="condition in selectedPattern.event.conditions" :key="condition.key" class="condition-row" :class="{ passed: condition.passed }"><span>{{ conditionLabel(condition.key) }}</span><strong>{{ conditionActualLabel(condition.actual) }}</strong><small>{{ expectedLabel(condition.expected) }}</small></div></div>
            <template v-if="selectedPattern.outcome">
              <h3>历史表现</h3>
              <div class="outcome-grid"><div v-for="metric in selectedPattern.outcome.metrics" :key="metric.window" class="outcome-card"><strong>{{ metric.window }}日 · {{ outcomeLabel(metric.label) }}</strong><span>未来收益 {{ formatPercent(metric.futureReturn) }}</span><span>最大有利变动 {{ formatPercent(metric.maxFavorableExcursion) }}</span><span>最大不利变动 {{ formatPercent(metric.maxAdverseExcursion) }}</span></div></div>
            </template>
            <p v-else class="empty-state">尚无完整未来表现。</p>
          </aside>
        </div>
      </template>
    </section>
  `,
};
