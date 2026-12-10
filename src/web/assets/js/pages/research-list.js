import { api } from "../api.js";
import { navigate } from "../router.js";
import { patternName } from "../components/pattern-list.js";
import {
  sampleModeLabel,
  statusLabel,
} from "../labels.js";

const patternOptions = [
  ["MA_CONVERGENCE_BREAKOUT", "均线收敛突破"],
  ["RANGE_VOLUME_BREAKOUT", "震荡放量突破"],
  ["BULLISH_LOW_VOLUME_PULLBACK", "上涨缩量回调"],
  ["PULLBACK_TREND_RECOVERY", "回调趋势恢复"],
  ["VOLATILITY_CONTRACTION_EXPANSION", "波动率收缩扩张"],
  ["MULTI_PERIOD_BULLISH_ALIGNMENT", "多周期趋势共振"],
];

export const ResearchListPage = {
  setup() {
    const loading = Vue.ref(true);
    const error = Vue.ref("");
    const data = Vue.ref({ items: [], total: 0, page: 1, pageSize: 20 });
    const showCreate = Vue.ref(false);
    const creating = Vue.ref(false);
    const form = Vue.reactive({
      name: "形态历史研究",
      patternId: "MA_CONVERGENCE_BREAKOUT",
      sampleMode: "all",
      groupBy: "pattern+category",
      windows: [5, 10, 20, 40, 60],
    });

    const load = async () => {
      loading.value = true;
      error.value = "";
      try {
        data.value = await api.get("/monitor/research/runs", {
          page: data.value.page,
          pageSize: 20,
        });
      } catch (caught) {
        error.value = caught.message;
      } finally {
        loading.value = false;
      }
    };

    const createRun = async () => {
      creating.value = true;
      error.value = "";
      try {
        const run = await api.post("/research/runs", {
          name: form.name,
          patternIds: [form.patternId],
          windows: form.windows,
          sampleMode: form.sampleMode,
          groupBy: form.groupBy.split("+").filter(Boolean),
        });
        showCreate.value = false;
        navigate(`/research/${run.id}`);
      } catch (caught) {
        error.value = caught.message;
      } finally {
        creating.value = false;
      }
    };

    Vue.onMounted(load);
    return {
      loading,
      error,
      data,
      showCreate,
      creating,
      form,
      patternOptions,
      load,
      createRun,
      navigate,
      patternName,
      statusLabel,
      sampleModeLabel,
    };
  },
  template: `
    <section class="page">
      <div class="page-heading">
        <div><p class="eyebrow">研究实验室</p><h1>历史形态研究</h1><p class="page-subtitle">比较技术形态出现后的收益、风险与持续性。</p></div>
        <button class="btn primary" @click="showCreate = true">新建研究</button>
      </div>
      <div v-if="loading" class="panel loading-panel"><div class="spinner"></div>正在加载研究...</div>
      <div v-else-if="error" class="panel error-state">{{ error }}</div>
      <div v-else-if="data.items.length === 0" class="panel empty-state">还没有研究任务，先创建一个历史研究。</div>
      <div v-else class="panel">
        <div class="research-run-list">
          <button v-for="run in data.items" :key="run.id" class="research-run-card" @click="navigate('/research/' + run.id)">
            <div><span class="status-pill" :class="run.status">{{ statusLabel(run.status) }}</span><h2>{{ run.name }}</h2><p>{{ run.config.patternIds.map(patternName).join(' · ') }} · {{ sampleModeLabel(run.config.sampleMode) }}</p></div>
            <div class="run-meta"><span>创建 {{ new Date(run.createdAt).toLocaleString('zh-CN') }}</span><span>{{ run.config.windows.join(' / ') }} 日</span><strong>查看详情 →</strong></div>
          </button>
        </div>
      </div>
      <div v-if="showCreate" class="drawer-backdrop" @click.self="showCreate = false">
        <form class="drawer panel form-stack" @submit.prevent="createRun">
          <button type="button" class="drawer-close" @click="showCreate = false">×</button>
          <p class="eyebrow">新建研究</p><h2>创建历史研究</h2>
          <label>研究名称<input v-model="form.name" required /></label>
          <label>形态<select v-model="form.patternId"><option v-for="[id,label] in patternOptions" :key="id" :value="id">{{ label }}</option></select></label>
          <label>样本口径<select v-model="form.sampleMode"><option value="all">全部样本</option><option value="non_overlapping">非重叠样本</option></select></label>
          <label>分组条件<select v-model="form.groupBy"><option value="pattern">形态</option><option value="pattern+category">形态 + ETF 分类</option><option value="pattern+direction">形态 + 趋势方向</option><option value="pattern+phase">形态 + 趋势阶段</option></select></label>
          <button class="btn primary" :disabled="creating">{{ creating ? '创建中...' : '创建研究' }}</button>
        </form>
      </div>
    </section>
  `,
};
