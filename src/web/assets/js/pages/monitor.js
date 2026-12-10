import { api, formatNumber, formatScale } from "../api.js";
import { navigate } from "../router.js";
import { patternName } from "../components/pattern-list.js";
import { trendLabel } from "../components/trend-badge.js";
import {
  categoryLabel,
  phaseLabel,
  resonanceLabel,
} from "../labels.js";

const patterns = [
  "MA_CONVERGENCE_BREAKOUT",
  "RANGE_VOLUME_BREAKOUT",
  "BULLISH_LOW_VOLUME_PULLBACK",
  "PULLBACK_TREND_RECOVERY",
  "VOLATILITY_CONTRACTION_EXPANSION",
  "MULTI_PERIOD_BULLISH_ALIGNMENT",
];

export const MonitorPage = {
  setup() {
    const loading = Vue.ref(true);
    const error = Vue.ref("");
    const summary = Vue.ref(null);
    const result = Vue.ref({ items: [], total: 0, page: 1, pageSize: 20 });
    const categories = Vue.ref([]);
    const filters = Vue.reactive({
      category: "",
      direction: "",
      phase: "",
      patternId: "",
      resonance: "",
      hasActivePattern: "",
      sortBy: "trend",
      sortOrder: "asc",
      page: 1,
      pageSize: 20,
    });

    const load = async () => {
      loading.value = true;
      error.value = "";
      try {
        const [summaryData, list, etfs] = await Promise.all([
          api.get("/monitor/summary"),
          api.get("/monitor/etfs", {
            ...filters,
            hasActivePattern:
              filters.hasActivePattern === ""
                ? undefined
                : filters.hasActivePattern === "true",
          }),
          api.get("/etfs"),
        ]);
        summary.value = summaryData;
        result.value = list;
        categories.value = [...new Set(etfs.map((etf) => etf.category))].sort();
      } catch (caught) {
        error.value = caught.message;
      } finally {
        loading.value = false;
      }
    };

    const clearFilters = () => {
      Object.assign(filters, {
        category: "",
        direction: "",
        phase: "",
        patternId: "",
        resonance: "",
        hasActivePattern: "",
        sortBy: "trend",
        sortOrder: "asc",
        page: 1,
        pageSize: 20,
      });
      load();
    };

    const changePage = (page) => {
      filters.page = page;
      load();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    Vue.onMounted(load);
    return {
      loading,
      error,
      summary,
      result,
      categories,
      filters,
      patterns,
      load,
      clearFilters,
      changePage,
      navigate,
      patternName,
      trendLabel,
      phaseLabel,
      resonanceLabel,
      categoryLabel,
      formatNumber,
      formatScale,
    };
  },
  template: `
    <section class="page">
      <div class="page-heading">
        <div>
          <p class="eyebrow">趋势雷达</p>
          <h1>趋势监控</h1>
          <p class="page-subtitle">从研究池中发现正在形成的中期趋势与形态机会。</p>
        </div>
        <div class="data-date" v-if="result.items.length">
          最新行情 {{ result.items[0].latestDate || '-' }}
        </div>
      </div>

      <div v-if="summary" class="summary-grid">
        <div class="summary-card"><span>ETF 总数</span><strong>{{ summary.totalEtfs }}</strong></div>
        <div class="summary-card bullish"><span>上涨趋势</span><strong>{{ summary.bullish + summary.strongBullish }}</strong></div>
        <div class="summary-card sideways"><span>震荡趋势</span><strong>{{ summary.sideways }}</strong></div>
        <div class="summary-card bearish"><span>下跌趋势</span><strong>{{ summary.bearish + summary.strongBearish }}</strong></div>
        <div class="summary-card pattern"><span>活跃形态</span><strong>{{ summary.activePatternCount }}</strong></div>
        <div class="summary-card muted"><span>数据不足</span><strong>{{ summary.insufficient }}</strong></div>
      </div>

      <div class="panel filters-panel">
        <div class="filter-grid">
          <label>ETF 分类<select v-model="filters.category"><option value="">全部</option><option v-for="item in categories" :key="item" :value="item">{{ categoryLabel(item) }}</option></select></label>
          <label>趋势方向<select v-model="filters.direction"><option value="">全部</option><option value="strong_bullish">强势上涨</option><option value="bullish">温和上涨</option><option value="sideways">震荡</option><option value="bearish">温和下降</option><option value="strong_bearish">强势下降</option><option value="insufficient">数据不足</option></select></label>
          <label>趋势阶段<select v-model="filters.phase"><option value="">全部</option><option v-for="phase in ['starting','accelerating','pullback','recovering','weakening','ending','ongoing','sideways','insufficient']" :key="phase" :value="phase">{{ phaseLabel(phase) }}</option></select></label>
          <label>活跃形态<select v-model="filters.patternId"><option value="">全部</option><option v-for="id in patterns" :key="id" :value="id">{{ patternName(id) }}</option></select></label>
          <label>多周期方向<select v-model="filters.resonance"><option value="">全部</option><option value="bullish">三周期看涨</option><option value="bearish">三周期看跌</option><option value="mixed">方向不一致</option><option value="insufficient">数据不足</option></select></label>
          <label>是否有形态<select v-model="filters.hasActivePattern"><option value="">全部</option><option value="true">有</option><option value="false">无</option></select></label>
          <label>排序<select v-model="filters.sortBy"><option value="trend">趋势优先</option><option value="pattern">活跃形态</option><option value="scale">规模</option><option value="code">代码</option></select></label>
          <div class="filter-actions"><button class="btn primary" @click="filters.page = 1; load()">应用筛选</button><button class="btn ghost" @click="clearFilters">清空</button></div>
        </div>
      </div>

      <div v-if="loading" class="panel loading-panel"><div class="spinner"></div>正在加载趋势数据...</div>
      <div v-else-if="error" class="panel error-state"><strong>无法加载监控数据</strong><p>{{ error }}</p><button class="btn" @click="load">重试</button></div>
      <div v-else-if="result.items.length === 0" class="panel empty-state">当前筛选条件下没有 ETF。</div>
      <div v-else class="panel table-panel">
        <div class="table-wrap">
          <table class="data-table monitor-table">
            <thead><tr><th>#</th><th>ETF</th><th>分类</th><th>规模</th><th>最新价</th><th>日</th><th>周</th><th>月</th><th>阶段</th><th>活跃形态</th><th>共振</th></tr></thead>
            <tbody>
              <tr v-for="(item, index) in result.items" :key="item.code" @click="navigate('/etf/' + item.code)">
                <td class="rank">{{ (result.page - 1) * result.pageSize + index + 1 }}</td>
                <td><div class="etf-cell"><strong>{{ item.name }}</strong><span>{{ item.code }}</span></div></td>
                <td><span class="category-tag">{{ categoryLabel(item.category) }}</span></td>
                <td>{{ formatScale(item.scale) }}</td>
                <td><div class="price-cell"><strong>{{ formatNumber(item.latestClose, 3) }}</strong><span>{{ item.latestDate }}</span></div></td>
                <td><trend-badge :direction="item.dailyTrend?.direction" compact /></td>
                <td><trend-badge :direction="item.weeklyTrend?.direction" compact /></td>
                <td><trend-badge :direction="item.monthlyTrend?.direction" compact /></td>
                <td>{{ phaseLabel(item.mainPhase) }}</td>
                <td><div class="pattern-chips"><span v-for="event in item.activePatterns.slice(0,2)" :key="event.id" class="mini-pill">{{ patternName(event.patternId) }}</span><span v-if="item.activePatterns.length > 2">+{{ item.activePatterns.length - 2 }}</span><span v-if="item.activePatterns.length === 0" class="muted">-</span></div></td>
                <td><span class="resonance" :class="item.resonance">{{ resonanceLabel(item.resonance) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="pagination">
          <span>共 {{ result.total }} 只 ETF</span>
          <div><button class="btn small" :disabled="result.page <= 1" @click="changePage(result.page - 1)">上一页</button><span>{{ result.page }} / {{ Math.max(1, Math.ceil(result.total / result.pageSize)) }}</span><button class="btn small" :disabled="result.page * result.pageSize >= result.total" @click="changePage(result.page + 1)">下一页</button></div>
        </div>
      </div>
    </section>
  `,
};
