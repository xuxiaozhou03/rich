import { currentRoute, navigate } from "./router.js";
import { TrendBadge } from "./components/trend-badge.js";
import { DataTable } from "./components/data-table.js";
import { PatternList } from "./components/pattern-list.js";
import { KlineChart } from "./components/kline-chart.js";
import { IndicatorChart } from "./components/indicator-chart.js";
import { MonitorPage } from "./pages/monitor.js";
import { EtfDetailPage } from "./pages/etf-detail.js";
import { ResearchListPage } from "./pages/research-list.js";
import { ResearchDetailPage } from "./pages/research-detail.js";
import { ExperimentListPage } from "./pages/experiment-list.js";
import { ExperimentDetailPage } from "./pages/experiment-detail.js";
import { label, routeLabels } from "./labels.js";

const pageMap = {
  monitor: MonitorPage,
  "etf-detail": EtfDetailPage,
  "research-list": ResearchListPage,
  "research-detail": ResearchDetailPage,
  "experiment-list": ExperimentListPage,
  "experiment-detail": ExperimentDetailPage,
};

const App = {
  setup() {
    const route = Vue.ref(currentRoute());
    const mobileOpen = Vue.ref(false);
    const onPopState = () => {
      route.value = currentRoute();
      mobileOpen.value = false;
    };
    window.addEventListener("popstate", onPopState);
    Vue.onBeforeUnmount(() => window.removeEventListener("popstate", onPopState));
    const page = Vue.computed(() => pageMap[route.value.name]);
    const active = (name) => route.value.name === name;
    const go = (path) => navigate(path);
    return {
      route,
      page,
      mobileOpen,
      active,
      go,
      routeLabels,
      label,
    };
  },
  template: `
    <div class="app-shell">
      <aside class="sidebar" :class="{ open: mobileOpen }">
        <button class="brand" @click="go('/')">
          <span class="brand-mark">E</span>
          <span><strong>ETF 趋势</strong><small>监控工作台</small></span>
        </button>
        <nav class="side-nav">
          <button :class="{ active: active('monitor') || active('etf-detail') }" @click="go('/')"><span>⌁</span>趋势监控</button>
          <button :class="{ active: active('research-list') || active('research-detail') }" @click="go('/research')"><span>⌕</span>历史研究</button>
          <button :class="{ active: active('experiment-list') || active('experiment-detail') }" @click="go('/experiments')"><span>⌘</span>研究实验</button>
        </nav>
        <div class="sidebar-foot"><span class="live-dot"></span>历史研究模式<br><small>无自动刷新 · 手动更新数据</small></div>
      </aside>
      <div class="workspace">
        <header class="topbar">
          <button class="mobile-menu" @click="mobileOpen = !mobileOpen">☰</button>
          <div class="crumb">ETF 趋势工作台 <span>/</span> {{ label(routeLabels, route.name, '趋势监控') }}</div>
          <div class="top-actions"><a href="/api/data/sync/runs" target="_blank">同步记录</a><a href="/api/data/issues" target="_blank">数据异常</a></div>
        </header>
        <main class="main-content">
          <component :is="page" :params="route.params" :key="route.name + JSON.stringify(route.params)" />
        </main>
      </div>
    </div>
  `,
};

const app = Vue.createApp(App);
app.component("trend-badge", TrendBadge);
app.component("data-table", DataTable);
app.component("pattern-list", PatternList);
app.component("kline-chart", KlineChart);
app.component("indicator-chart", IndicatorChart);
app.mount("#app");
