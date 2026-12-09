const groups = {
  MACD: [
    ["macdDIF", "#67d5ff"],
    ["macdDEA", "#f5c35b"],
    ["macdHistogram", "#c795ff"],
  ],
  RSI: [["rsi14", "#f5c35b"]],
  ROC: [
    ["roc20", "#67d5ff"],
    ["roc60", "#c795ff"],
  ],
  ATR: [["atr14", "#ff8fab"]],
  ADX: [["adx14", "#f5c35b"]],
  DMI: [
    ["plusDI", "#21c77a"],
    ["minusDI", "#f05d6f"],
    ["dx", "#67d5ff"],
  ],
};

export const IndicatorChart = {
  props: {
    indicators: { type: Array, default: () => [] },
    group: { type: String, default: "MACD" },
  },
  setup(props) {
    const container = Vue.ref(null);
    let chart = null;

    const render = () => {
      if (!container.value || !window.LightweightCharts) return;
      chart?.remove();
      chart = LightweightCharts.createChart(container.value, {
        height: 220,
        layout: {
          background: { color: "#101722" },
          textColor: "#8796aa",
        },
        grid: {
          vertLines: { color: "rgba(255,255,255,.035)" },
          horzLines: { color: "rgba(255,255,255,.035)" },
        },
        rightPriceScale: { borderColor: "rgba(255,255,255,.08)" },
        timeScale: { borderColor: "rgba(255,255,255,.08)" },
      });
      for (const [field, color] of groups[props.group] || []) {
        const series = chart.addLineSeries({
          color,
          lineWidth: 1.5,
          priceLineVisible: false,
        });
        series.setData(
          props.indicators
            .filter((point) => point.values[field] !== null)
            .map((point) => ({
              time: point.date,
              value: point.values[field],
            })),
        );
      }
      chart.timeScale().fitContent();
      chart.applyOptions({ width: container.value.clientWidth });
    };

    Vue.onMounted(render);
    Vue.watch(
      () => [props.indicators, props.group],
      render,
      { deep: true },
    );
    Vue.onBeforeUnmount(() => chart?.remove());
    return { container };
  },
  template: `<div ref="container" class="indicator-chart"></div>`,
};
