import { api } from "../api.js";
import { navigate } from "../router.js";
import { patternName } from "../components/pattern-list.js";
import {
  sampleModeLabel,
  statusLabel,
} from "../labels.js";

const patterns = [
  ["MA_CONVERGENCE_BREAKOUT", "均线收敛突破"],
  ["RANGE_VOLUME_BREAKOUT", "震荡放量突破"],
  ["BULLISH_LOW_VOLUME_PULLBACK", "上涨缩量回调"],
  ["PULLBACK_TREND_RECOVERY", "回调趋势恢复"],
  ["VOLATILITY_CONTRACTION_EXPANSION", "波动率收缩扩张"],
  ["MULTI_PERIOD_BULLISH_ALIGNMENT", "多周期趋势共振"],
];

export const ExperimentListPage = {
  setup() {
    const loading = Vue.ref(true);
    const error = Vue.ref("");
    const data = Vue.ref({ items: [], total: 0 });
    const showCreate = Vue.ref(false);
    const saving = Vue.ref(false);
    const runningId = Vue.ref("");
    const form = Vue.reactive({
      name: "参数实验",
      patternId: "MA_CONVERGENCE_BREAKOUT",
      etfCodes: "510300.SH,515650.SH",
      windows: [20, 60],
      sampleMode: "all",
      parameterSets: '[\n  {\"maxDeviation\": 0.02},\n  {\"maxDeviation\": 0.03},\n  {\"maxDeviation\": 0.05}\n]',
    });

    const load = async () => {
      loading.value = true;
      error.value = "";
      try {
        data.value = await api.get("/monitor/research/experiments");
      } catch (caught) {
        error.value = caught.message;
      } finally {
        loading.value = false;
      }
    };

    const create = async () => {
      saving.value = true;
      error.value = "";
      try {
        const parameterSets = JSON.parse(form.parameterSets);
        const experiment = await api.post("/monitor/research/experiments", {
          name: form.name,
          patternId: form.patternId,
          etfCodes: form.etfCodes
            .split(",")
            .map((code) => code.trim())
            .filter(Boolean),
          windows: form.windows,
          sampleMode: form.sampleMode,
          parameterSets,
        });
        showCreate.value = false;
        navigate(`/experiments/${experiment.id}`);
      } catch (caught) {
        error.value = caught.message;
      } finally {
        saving.value = false;
      }
    };

    const execute = async (experiment) => {
      runningId.value = experiment.id;
      try {
        await api.post(`/monitor/research/experiments/${experiment.id}/execute`);
        await load();
      } catch (caught) {
        error.value = caught.message;
      } finally {
        runningId.value = "";
      }
    };

    Vue.onMounted(load);
    return {
      loading,
      error,
      data,
      showCreate,
      saving,
      runningId,
      form,
      patterns,
      load,
      create,
      execute,
      navigate,
      patternName,
      statusLabel,
      sampleModeLabel,
    };
  },
  template: `
    <section class="page">
      <div class="page-heading"><div><p class="eyebrow">参数实验室</p><h1>研究实验</h1><p class="page-subtitle">使用独立配置验证不同识别参数，不污染正式形态数据。</p></div><button class="btn primary" @click="showCreate = true">创建实验</button></div>
      <div v-if="loading" class="panel loading-panel"><div class="spinner"></div>正在加载实验...</div>
      <div v-else-if="error" class="panel error-state">{{ error }}</div>
      <div v-else-if="data.items.length === 0" class="panel empty-state">暂无参数实验。</div>
      <div v-else class="experiment-grid">
        <article v-for="experiment in data.items" :key="experiment.id" class="panel experiment-card">
          <span class="status-pill" :class="experiment.status">{{ statusLabel(experiment.status) }}</span>
          <h2>{{ experiment.name }}</h2><p>{{ patternName(experiment.patternId) }}</p>
          <div class="experiment-meta"><span>{{ experiment.config.parameterSets.length }} 组参数</span><span>{{ experiment.config.windows.join(' / ') }} 日</span><span>{{ sampleModeLabel(experiment.config.sampleMode) }}</span></div>
          <div class="card-actions"><button class="btn small" @click="navigate('/experiments/' + experiment.id)">查看详情</button><button class="btn small primary" :disabled="runningId === experiment.id" @click="execute(experiment)">{{ runningId === experiment.id ? '执行中...' : '执行' }}</button></div>
        </article>
      </div>
      <div v-if="showCreate" class="drawer-backdrop" @click.self="showCreate = false">
        <form class="drawer panel form-stack" @submit.prevent="create">
          <button type="button" class="drawer-close" @click="showCreate = false">×</button><p class="eyebrow">新建实验</p><h2>创建参数实验</h2>
          <label>实验名称<input v-model="form.name" required /></label>
          <label>形态<select v-model="form.patternId"><option v-for="[id,label] in patterns" :key="id" :value="id">{{ label }}</option></select></label>
          <label>ETF 代码（逗号分隔）<input v-model="form.etfCodes" placeholder="留空表示全部研究池" /></label>
          <label>样本口径<select v-model="form.sampleMode"><option value="all">全部样本</option><option value="non_overlapping">非重叠样本</option></select></label>
          <label>参数组合 JSON<textarea v-model="form.parameterSets" rows="7"></textarea></label>
          <button class="btn primary" :disabled="saving">{{ saving ? '创建中...' : '创建实验' }}</button>
        </form>
      </div>
    </section>
  `,
};
