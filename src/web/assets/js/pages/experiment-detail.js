import { api, formatPercent } from "../api.js";
import { patternName } from "../components/pattern-list.js";
import {
  parameterSetLabel,
  statusLabel,
} from "../labels.js";

export const ExperimentDetailPage = {
  props: { params: { type: Object, required: true } },
  setup(props) {
    const loading = Vue.ref(true);
    const error = Vue.ref("");
    const running = Vue.ref(false);
    const detail = Vue.ref(null);

    const load = async () => {
      loading.value = true;
      error.value = "";
      try {
        detail.value = await api.get(
          `/monitor/research/experiments/${props.params.id}`,
        );
      } catch (caught) {
        error.value = caught.message;
      } finally {
        loading.value = false;
      }
    };

    const execute = async () => {
      running.value = true;
      error.value = "";
      try {
        await api.post(
          `/monitor/research/experiments/${props.params.id}/execute`,
        );
        await load();
      } catch (caught) {
        error.value = caught.message;
      } finally {
        running.value = false;
      }
    };

    Vue.onMounted(load);
    return {
      loading,
      error,
      running,
      detail,
      load,
      execute,
      patternName,
      formatPercent,
      statusLabel,
      parameterSetLabel,
    };
  },
  template: `
    <section class="page">
      <div v-if="loading" class="panel loading-panel"><div class="spinner"></div>正在加载实验...</div>
      <div v-else-if="error && !detail" class="panel error-state">{{ error }}</div>
      <template v-else-if="detail">
        <div class="page-heading"><div><p class="eyebrow">参数实验</p><h1>{{ detail.experiment.name }}</h1><p class="page-subtitle">{{ patternName(detail.experiment.patternId) }}</p></div><button class="btn primary" :disabled="running" @click="execute">{{ running ? '执行中...' : '执行实验' }}</button></div>
        <div class="detail-meta panel"><div><span>状态</span><strong>{{ statusLabel(detail.experiment.status) }}</strong></div><div><span>参数组合</span><strong>{{ detail.experiment.config.parameterSets.length }}</strong></div><div><span>观察窗口</span><strong>{{ detail.experiment.config.windows.join(' / ') }} 日</strong></div><div><span>完成时间</span><strong>{{ detail.experiment.completedAt ? new Date(detail.experiment.completedAt).toLocaleString('zh-CN') : '-' }}</strong></div></div>
        <div v-if="!detail.experiment.result" class="panel empty-state">实验尚未执行，执行后将在这里显示参数对比。</div>
        <div v-else class="parameter-results">
          <article v-for="(parameter, index) in detail.experiment.result.parameterResults" :key="index" class="panel parameter-card">
            <p class="eyebrow">参数组合 {{ index + 1 }}</p><h2>{{ parameterSetLabel(parameter.parameterSet) }}</h2>
            <div v-for="group in parameter.groups" :key="group.window + group.patternId" class="parameter-metric-row"><span>{{ group.window }} 日</span><strong>样本 {{ group.validSampleCount }}</strong><span>持续上涨 {{ formatPercent(group.sustainedStats.rate) }}</span><span>平均收益 {{ formatPercent(group.returnStats.mean) }}</span><span>最大不利变动 {{ formatPercent(group.riskStats.meanMae) }}</span></div>
          </article>
        </div>
      </template>
    </section>
  `,
};
