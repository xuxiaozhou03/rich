export const directionLabels = {
  strong_bullish: "强势上涨",
  bullish: "温和上涨",
  sideways: "震荡",
  bearish: "温和下降",
  strong_bearish: "强势下降",
  insufficient: "数据不足",
};

export const phaseLabels = {
  starting: "趋势启动",
  accelerating: "趋势加速",
  pullback: "趋势回调",
  recovering: "趋势恢复",
  weakening: "趋势衰退",
  ending: "趋势结束",
  ongoing: "趋势延续",
  sideways: "震荡阶段",
  insufficient: "数据不足",
};

export const statusLabels = {
  active: "活跃",
  expired: "已过期",
  pending: "待执行",
  running: "执行中",
  completed: "已完成",
  failed: "失败",
};

export const periodLabels = {
  day: "日 K",
  week: "周 K",
  month: "月 K",
};

export const resonanceLabels = {
  bullish: "三周期看涨",
  bearish: "三周期看跌",
  mixed: "方向不一致",
  insufficient: "数据不足",
};

export const sampleLevelLabels = {
  insufficient: "样本不足",
  low: "样本较少",
  medium: "样本适中",
  high: "样本充足",
};

export const sampleModeLabels = {
  all: "全部样本",
  non_overlapping: "非重叠样本",
};

export const outcomeLabelLabels = {
  sustained_uptrend: "持续上涨",
  positive: "上涨",
  negative: "下跌",
  sideways: "震荡",
  insufficient: "数据不足",
};

const patternLabels = {
  MA_CONVERGENCE_BREAKOUT: "均线收敛突破",
  RANGE_VOLUME_BREAKOUT: "震荡放量突破",
  BULLISH_LOW_VOLUME_PULLBACK: "上涨缩量回调",
  PULLBACK_TREND_RECOVERY: "回调趋势恢复",
  VOLATILITY_CONTRACTION_EXPANSION: "波动率收缩扩张",
  MULTI_PERIOD_BULLISH_ALIGNMENT: "多周期趋势共振",
};

export const routeLabels = {
  monitor: "趋势监控",
  "etf-detail": "ETF 详情",
  "research-list": "历史研究",
  "research-detail": "研究详情",
  "experiment-list": "研究实验",
  "experiment-detail": "实验详情",
};

export const groupKeyLabels = {
  pattern: "形态",
  category: "ETF 分类",
  direction: "趋势方向",
  phase: "趋势阶段",
  all: "全部",
};

export const featureLabels = {
  ma5_ma20: "MA5 与 MA20 偏离",
  ma10_ma20: "MA10 与 MA20 偏离",
  ma20_ma60: "MA20 与 MA60 偏离",
  ma60_ma120: "MA60 与 MA120 偏离",
  ma20_ma60_ma120: "中长期均线结构",
  ma_alignment: "均线排列",
  ma20_slope10: "MA20 十日斜率",
  ma60_slope10: "MA60 十日斜率",
  close_slope20: "收盘价二十日斜率",
  close_slope60: "收盘价六十日斜率",
  close_ma20: "收盘价相对 MA20",
  close_ma60: "收盘价相对 MA60",
  high20_position: "二十日高点位置",
  low20_position: "二十日低点位置",
  atr14_ratio: "ATR14 比率",
  boll_width: "布林带宽度",
  volatility20: "二十日波动率",
  volatility60: "六十日波动率",
  volume_ratio5: "五日成交量比率",
  volume_ratio20: "二十日成交量比率",
  volume_change: "成交量变化",
  amount_ma20: "二十日平均成交额",
  return5: "五日收益",
  return20: "二十日收益",
  drawdown20: "二十日回撤",
  max_return20: "二十日最高涨幅",
};

export const conditionLabels = {
  ma_converged_within_20_weeks: "二十周内均线曾收敛",
  close_above_previous_20_high: "收盘价突破前二十期最高价",
  close_above_ma20: "收盘价高于 MA20",
  close_above_daily_ma20: "收盘价高于日线 MA20",
  volume_above_previous_20_average: "成交量高于前二十期均量",
  range_width_within_limit: "震荡区间幅度受限",
  volume_above_threshold: "成交量达到放量阈值",
  weekly_trend_bullish: "周线趋势向上",
  minimum_down_days: "近期下跌天数达到要求",
  close_above_weekly_ma60: "收盘价高于周线 MA60",
  low_volume: "成交量收缩",
  drawdown_within_limit: "回调幅度在限制内",
  previous_low_volume_pullback: "近期出现过缩量回调",
  close_above_previous_close: "收盘价高于前一日",
  volume_above_previous_five_average: "成交量高于前五日均量",
  boll_width_below_quantile: "布林带宽度低于历史分位",
  monthly_trend_bullish: "月线趋势向上",
  daily_close_above_ma20: "收盘价高于日线 MA20",
  daily_ma20_slope_positive: "日线 MA20 斜率为正",
};

const expectedLabels = {
  "close > MA20": "高于 MA20",
  "close > daily MA20": "高于日线 MA20",
  "close > previous 20-week high": "高于前二十周最高价",
  "close > previous 20-day high": "高于前二十日最高价",
  "close > previous close": "高于前一日收盘价",
  "volume ratio > 1": "成交量比率大于 1",
  ">= 3": "至少 3 天",
  "< 0.8": "低于 0.8",
  "bullish or strong_bullish": "温和上涨或强势上涨",
  "> 0": "大于 0",
  "daily close > weekly MA60": "高于周线 MA60",
  "volume > previous 5-day average": "高于前五日均量",
  "at least one occurrence in the last 20 days": "最近二十日至少出现一次",
  "absolute drawdown <= 0.1": "绝对回撤不超过 10%",
};

export const label = (dictionary, value, fallback = "-") =>
  dictionary[value] ?? value ?? fallback;

export const phaseLabel = (value) => label(phaseLabels, value);
export const statusLabel = (value) => label(statusLabels, value);
export const periodLabel = (value) => label(periodLabels, value);
export const resonanceLabel = (value) => label(resonanceLabels, value);
export const sampleLevelLabel = (value) => label(sampleLevelLabels, value);
export const sampleModeLabel = (value) => label(sampleModeLabels, value);
export const categoryLabel = (value) =>
  value === "AI" ? "人工智能" : value;
export const outcomeLabel = (value) => label(outcomeLabelLabels, value);
export const featureLabel = (value) => label(featureLabels, value);

export const conditionLabel = (value) => label(conditionLabels, value);
export const expectedLabel = (value) => {
  if (!value) return "-";
  if (expectedLabels[value]) return expectedLabels[value];
  let translated = value
    .replace(/^absolute MA20\/MA60 deviation <= ([0-9.]+)$/, "MA20/MA60 绝对偏离不超过 $1")
    .replace(/^range width <= ([0-9.]+)$/, "区间宽度不超过 $1")
    .replace(/^volume ratio > ([0-9.]+)$/, "成交量比率大于 $1")
    .replace(/^absolute drawdown <= ([0-9.]+)$/, "绝对回撤不超过 $1")
    .replace(
      /^boll width < historical 20% quantile \((.+)\)$/,
      "布林带宽度低于历史 20% 分位（$1）",
    );
  return translated
    .replace(/\bclose\b/g, "收盘价")
    .replace(/\bvolume\b/g, "成交量")
    .replace(/\bratio\b/g, "比率")
    .replace(/\bhistorical\b/g, "历史")
    .replace(/\bquantile\b/g, "分位")
    .replace(/\bweek\b/g, "周")
    .replace(/\bday\b/g, "日");
};

export const conditionActualLabel = (value) => {
  if (typeof value !== "string") return value ?? "-";
  return directionLabels[value] ?? phaseLabels[value] ?? value;
};

export const featureValueLabel = (value) => {
  if (value === true) return "是";
  if (value === false) return "否";
  if (value === null || value === undefined) return "-";
  const mapping = {
    bullish: "多头排列",
    bearish: "空头排列",
    mixed: "混合排列",
    insufficient: "数据不足",
  };
  return mapping[value] ?? value;
};

export const groupKeyLabel = (value) =>
  String(value || "all")
    .split("+")
    .map((item) => groupKeyLabels[item] ?? item)
    .join(" + ");

export const groupValueLabel = (value) =>
  String(value ?? "")
    .split("|")
    .map((item) => {
      return (
        directionLabels[item] ??
        phaseLabels[item] ??
        statusLabels[item] ??
        patternLabels[item] ??
        (item === "AI" ? "人工智能" : item)
      );
    })
    .join(" · ");

export const parameterSetLabel = (parameterSet) => {
  const labels = {
    maxDeviation: "均线偏离阈值",
    period: "观察周期",
    maxRangeWidth: "区间宽度阈值",
    volumeRatio: "放量倍数",
    pullbackDays: "回调观察天数",
    minimumDownDays: "最少下跌天数",
    maxDrawdown: "最大回撤限制",
    bollQuantile: "布林带分位阈值",
    bollPeriod: "布林带历史窗口",
    adxStrongThreshold: "强势 ADX 阈值",
    adxAccelerationThreshold: "加速 ADX 阈值",
  };
  return Object.entries(parameterSet || {})
    .map(([key, value]) => `${labels[key] ?? key}: ${value}`)
    .join(" · ");
};
