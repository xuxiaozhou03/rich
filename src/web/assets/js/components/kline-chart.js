export const KlineChart = {
  props: {
    klines: { type: Array, default: () => [] },
    indicators: { type: Array, default: () => [] },
    overlays: { type: Array, default: () => [] },
    height: { type: Number, default: 430 },
  },
  setup(props) {
    const container = Vue.ref(null);
    let chart = null;
    let resizeObserver = null;

    const render = () => {
      if (!container.value || !window.LightweightCharts) return;
      if (chart) chart.remove();
      chart = LightweightCharts.createChart(container.value, {
        height: props.height,
        layout: {
          background: { color: "#101722" },
          textColor: "#8796aa",
          fontFamily: "Inter, system-ui, sans-serif",
        },
        grid: {
          vertLines: { color: "rgba(255,255,255,.045)" },
          horzLines: { color: "rgba(255,255,255,.045)" },
        },
        crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
        rightPriceScale: { borderColor: "rgba(255,255,255,.08)" },
        timeScale: {
          borderColor: "rgba(255,255,255,.08)",
          timeVisible: false,
        },
      });

      const candle = chart.addCandlestickSeries({
        upColor: "#21c77a",
        downColor: "#f05d6f",
        borderVisible: false,
        wickUpColor: "#21c77a",
        wickDownColor: "#f05d6f",
      });
      candle.setData(
        props.klines.map((row) => ({
          time: row.date,
          open: row.open,
          high: row.high,
          low: row.low,
          close: row.close,
        })),
      );

      const volume = chart.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "",
      });
      volume.priceScale().applyOptions({
        scaleMargins: { top: 0.82, bottom: 0 },
      });
      volume.setData(
        props.klines.map((row) => ({
          time: row.date,
          value: row.volume,
          color:
            row.close >= row.open
              ? "rgba(33,199,122,.32)"
              : "rgba(240,93,111,.32)",
        })),
      );

      const colors = ["#67d5ff", "#f5c35b", "#c795ff", "#6ee7b7", "#ff8fab"];
      props.overlays.forEach((field, index) => {
        const series = chart.addLineSeries({
          color: colors[index % colors.length],
          lineWidth: 1.5,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        series.setData(
          props.indicators
            .filter((point) => point.values[field] !== null)
            .map((point) => ({
              time: point.date,
              value: point.values[field],
            })),
        );
      });
      chart.timeScale().fitContent();

      resizeObserver = new ResizeObserver(() => {
        if (chart && container.value) {
          chart.applyOptions({ width: container.value.clientWidth });
        }
      });
      resizeObserver.observe(container.value);
      chart.applyOptions({ width: container.value.clientWidth });
    };

    Vue.onMounted(render);
    Vue.watch(
      () => [props.klines, props.indicators, props.overlays],
      render,
      { deep: true },
    );
    Vue.onBeforeUnmount(() => {
      resizeObserver?.disconnect();
      chart?.remove();
    });
    return { container };
  },
  template: `<div ref="container" class="kline-chart"></div>`,
};
