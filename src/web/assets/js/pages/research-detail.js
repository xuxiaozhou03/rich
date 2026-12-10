import { api, formatNumber, formatPercent } from "../api.js";
import { navigate } from "../router.js";
import { patternName } from "../components/pattern-list.js";
import {
  groupKeyLabel,
  groupValueLabel,
  sampleLevelLabel,
  sampleModeLabel,
  statusLabel,
} from "../labels.js";

export const ResearchDetailPage = {
  props: { params: { type: Object, required: true } },
  setup(props) {
    const loading = Vue.ref(true);
    const error = Vue.ref("");
    const executing = Vue.ref(false);
    const detail = Vue.ref(null);
    const results = Vue.ref([]);
    const selectedWindow = Vue.ref(20);
    const selectedResult = Vue.ref(null);
    const samples = Vue.ref([]);

    const loadResults = async () => {
      const data = await api.get(
        `/monitor/research/runs/${props.params.id}/results`,
        { pageSize: 100 },
      );
      results.value = data.items;
    };

    const load = async () => {
      loading.value = true;
      error.value = "";
      try {
        const [detailData] = await Promise.all([
          api.get(`/monitor/research/runs/${props.params.id}`),
          loadResults(),
        ]);
        detail.value = detailData.run;
      } catch (caught) {
        error.value = caught.message;
      } finally {
        loading.value = false;
      }
    };

    const execute = async () => {
      executing.value = true;
      error.value = "";
      try {
        await api.post(`/research/runs/${props.params.id}/execute`);
        await load();
      } catch (caught) {
        error.value = caught.message;
      } finally {
        executing.value = false;
      }
    };

    const showSamples = async (result) => {
      selectedResult.value = result;
      try {
        const data = await api.get(
          `/monitor/research/results/${result.id}/samples`,
          { pageSize: 100 },
        );
        samples.value = data.items;
      } catch (caught) {
        error.value = caught.message;
      }
    };

    const windowResults = Vue.computed(() =>
      results.value.filter((row) => row.window === selectedWindow.value),
    );
    const chartResults = Vue.computed(() =>
      [...windowResults.value]
        .sort((a, b) => b.validSampleCount - a.validSampleCount)
        .slice(0, 10),
    );
    const maxRate = Vue.computed(() =>
      Math.max(
        0.01,
        ...chartResults.value.map(
          (row) =>
            row.sustainedStats.rate ??
            row.returnStats.positiveRate ??
            0,
        ),
      ),
    );

    Vue.onMounted(load);
    return {
      loading,
      error,
      executing,
      detail,
      results,
      selectedWindow,
      selectedResult,
      samples,
      windowResults,
      chartResults,
      maxRate,
      load,
      execute,
      showSamples,
      navigate,
      patternName,
      formatNumber,
      formatPercent,
      statusLabel,
      sampleModeLabel,
      groupKeyLabel,
      groupValueLabel,
      sampleLevelLabel,
    };
  },
  template: `
    <section class="page">
      <div v-if="loading" class="panel loading-panel"><div class="spinner"></div>正在加载研究结果...</div>
      <div v-else-if="error && !detail" class="panel error-state">{{ error }}</div>
      <template v-else-if="detail">
        <div class="page-heading"><div><p class="eyebrow">研究报告</p><h1>{{ detail.name }}</h1><p class="page-subtitle">{{ detail.config.patternIds.map(patternName).join(' · ') }}</p></div><button class="btn primary" :disabled="executing" @click="execute">{{ executing ? '执行中...' : '重新执行' }}</button></div>
        <div class="detail-meta panel"><div><span>状态</span><strong>{{ statusLabel(detail.status) }}</strong></div><div><span>样本口径</span><strong>{{ sampleModeLabel(detail.config.sampleMode) }}</strong></div><div><span>分组</span><strong>{{ groupKeyLabel(detail.config.groupBy.join('+')) }}</strong></div><div><span>完成时间</span><strong>{{ detail.completedAt ? new Date(detail.completedAt).toLocaleString('zh-CN') : '-' }}</strong></div></div>
        <div class="segmented window-tabs"><button v-for="window in [5,10,20,40,60]" :key="window" :class="{ active: selectedWindow === window }" @click="selectedWindow = window">{{ window }} 日</button></div>
        <div class="panel comparison-panel">
          <div class="panel-heading"><div><h2>分组持续性对比</h2><p>按有效样本数展示前 10 个分组</p></div></div>
          <div v-if="chartResults.length === 0" class="empty-state">暂无研究结果</div>
          <div v-else class="bar-chart">
            <div v-for="row in chartResults" :key="row.id" class="bar-row"><span class="bar-label">{{ groupValueLabel(row.groupValue) }}</span><div class="bar-track"><div class="bar-fill" :style="{ width: ((row.sustainedStats.rate || row.returnStats.positiveRate || 0) / maxRate * 100) + '%' }"></div></div><strong>{{ formatPercent(row.sustainedStats.rate ?? row.returnStats.positiveRate) }}</strong><small>样本 {{ row.validSampleCount }}</small></div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-heading"><div><h2>统计分组</h2><p>{{ windowResults.length }} 组，点击查看有效样本</p></div></div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>分组</th><th>样本</th><th>收益均值</th><th>正收益比例</th><th>持续上涨比例</th><th>最大有利变动</th><th>最大不利变动</th><th>操作</th></tr></thead><tbody><tr v-for="row in windowResults" :key="row.id"><td>{{ groupValueLabel(row.groupValue) }}</td><td><span class="sample-level" :class="row.sampleLevel">{{ row.validSampleCount }} · {{ sampleLevelLabel(row.sampleLevel) }}</span></td><td>{{ formatPercent(row.returnStats.mean) }}</td><td>{{ formatPercent(row.returnStats.positiveRate) }}</td><td>{{ formatPercent(row.sustainedStats.rate) }}</td><td>{{ formatPercent(row.riskStats.meanMfe) }}</td><td>{{ formatPercent(row.riskStats.meanMae) }}</td><td><button class="btn small" @click="showSamples(row)">查看样本</button></td></tr></tbody></table></div>
        </div>
        <div v-if="selectedResult" class="drawer-backdrop" @click.self="selectedResult = null">
          <aside class="drawer panel"><button class="drawer-close" @click="selectedResult = null">×</button><p class="eyebrow">可追溯样本</p><h2>{{ groupValueLabel(selectedResult.groupValue) }}</h2><p class="page-subtitle">实际参与 {{ selectedResult.window }} 日统计的事件</p><div class="sample-list"><button v-for="sample in samples" :key="sample.event.id" class="sample-row" @click="navigate('/etf/' + sample.event.code)"><div><strong>{{ sample.etf?.name || sample.event.code }}</strong><span>{{ patternName(sample.event.patternId) }}</span></div><div><span>{{ sample.event.triggerDate }}</span><span>{{ sample.outcome ? formatPercent(sample.outcome.metrics.find(m => m.window === selectedResult.window)?.futureReturn) : '-' }}</span></div></button></div></aside>
        </div>
      </template>
    </section>
  `,
};
