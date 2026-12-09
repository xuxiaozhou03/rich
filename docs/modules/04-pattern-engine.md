# 04 — Pattern Engine

## 1. 模块目标

Pattern Engine 负责根据 K 线、Indicator Engine 指标和 Feature Engine 特征，识别 ETF 的趋势状态和技术形态。

核心研究目标：

**识别 ETF 当前处于什么趋势方向、什么趋势阶段，以及正在形成什么技术形态。**

第一版包含三类识别结果：

1. 趋势方向：强势上涨、温和上涨、震荡、温和下降、强势下降。
2. 趋势阶段：启动、加速、回调、恢复、衰退、结束、延续。
3. 技术形态：均线收敛突破、震荡突破、缩量回调、趋势恢复、波动率收缩、多周期共振。

三类结果分别计算、分别输出。

不将它们合并为一个简单的趋势分数。

不负责：

- 行情数据采集。
- 指标计算。
- 基础特征计算。
- 未来收益统计。
- 形态有效性评价。
- 自动交易和订单执行。

## 2. 设计原则

### 2.1 规则可解释

每一个趋势状态和技术形态都必须有明确的识别条件。

识别结果需要保留：

- 识别类型。
- 识别日期。
- 使用的周期。
- 触发条件。
- 实际指标和特征值。
- 识别状态。

不能只输出一个无法解释的分数。

### 2.2 不使用未来数据

识别日期为 T 时，只能使用 T 日及之前已经产生的数据。

禁止使用：

- T+1 及之后的 K 线。
- 未来最高价。
- 未来最低价。
- 未来收益率。
- 未来形态是否成功的信息。

未来表现统一由 Outcome Engine 计算。

### 2.3 当前未完成周 K、月 K 参与识别

**未完成周 K、月 K 同样参与趋势判断和形态识别。**

周 K、月 K 由日 K 聚合生成：

- 完整周 K：包含历史已完成周和当前未完成周。
- 完整月 K：包含历史已完成月和当前未完成月。

Indicator Engine、Feature Engine、Pattern Engine 均使用完整的聚合数据。

不增加 `isComplete` 字段，不区分已完成和未完成周期的两套计算 API。

当前周 K、月 K 随着日 K 更新而变化，其对应的指标、特征和趋势状态也允许变化。

### 2.4 历史研究与当前监控的数据边界

两个场景必须使用相同的历史数据边界规则。

**当前监控：**

- 使用当前最新日 K。
- 聚合得到包含当前未完成周、月的周 K 和月 K。
- 使用最新聚合结果计算指标、特征和形态。
- 当前趋势状态允许随日 K 更新而变化。

**历史研究：**

- 观察日期为 T 时，只能使用 T 日及之前的日 K。
- 周 K、月 K 必须根据截至 T 日的日 K 重新聚合。
- 当前未完成周、月也必须参与 T 日的判断。
- 不允许使用今天已经形成的完整周 K、月 K 回填过去的观察日期。

历史研究必须能够还原当时实际可见的市场状态。

### 2.5 趋势方向与技术形态独立

例如：

某 ETF 当前趋势方向为上涨，但正在出现缩量回调。

应输出：

- 趋势方向：上涨。
- 趋势阶段：趋势回调。
- 技术形态：上涨趋势缩量回调。

不能因为出现回调就直接判定趋势转为下降。

### 2.6 规则参数统一管理

所有阈值、窗口和参数统一放在 PatternConfig。

第一版不提供前端参数编辑。

后续 Research Engine 可以针对不同参数组合进行研究。

## 3. 周期体系

三个周期承担不同职责。

| 周期 | 职责     | 使用方式                       |
| ---- | -------- | ------------------------------ |
| 月 K | 长期方向 | 判断长期趋势背景               |
| 周 K | 中期趋势 | 核心趋势方向和阶段             |
| 日 K | 局部形态 | 识别突破、回调、恢复等局部变化 |

### 3.1 周 K

周 K 是核心趋势周期。

趋势方向和趋势阶段以周 K 为主要判断依据。

当前未完成周 K 同样参与判断。

### 3.2 日 K

日 K 用于观察：

- 局部突破。
- 短期均线结构。
- 成交量变化。
- 回调深度。
- 短期趋势恢复。

日 K 用于辅助观察周 K 中期趋势下的局部变化。

### 3.3 月 K

月 K 用于观察长期趋势背景。

当前未完成月 K 同样参与多周期趋势判断。

### 3.4 周 K、月 K 聚合要求

Data Engine 或独立 K 线聚合服务负责从日 K 生成周 K、月 K。

聚合规则：

- Open：周期内第一根日 K 的 open。
- High：周期内所有日 K 的 high 最大值。
- Low：周期内所有日 K 的 low 最小值。
- Close：周期内最后一根日 K 的 close。
- Volume：周期内日 K volume 求和。
- Amount：周期内日 K amount 求和；存在缺失时不估算，聚合结果为 null。

周 K 按自然周聚合，月 K 按自然月聚合。

当前周、当前月只要存在日 K，就生成对应聚合 K 线。

历史观察日期必须使用截至该日期的日 K 重新聚合，不能引用观察日期之后的数据。

## 4. 趋势方向识别

趋势方向分为五种状态：

```ts
type TrendDirection =
  | "strong_bullish"
  | "bullish"
  | "sideways"
  | "bearish"
  | "strong_bearish"
  | "insufficient";
```

含义：

| 状态           | 含义     |
| -------------- | -------- |
| strong_bullish | 强势上涨 |
| bullish        | 温和上涨 |
| sideways       | 震荡     |
| bearish        | 温和下降 |
| strong_bearish | 强势下降 |
| insufficient   | 数据不足 |

### 4.1 使用特征

以周 K 为核心，使用：

- MA20、MA60、MA120。
- ma20_ma60。
- ma60_ma120。
- ma20_slope10。
- ma60_slope10。
- close_ma20。
- close_ma60。
- ADX14。
- +DI、-DI。

其中 `ma60_slope10` 由 Feature Engine 提供，不允许 Pattern Engine 自行计算。

Feature Engine 必须提供：

```ts
ma60_slope10: (MA60(t) / MA60(t - 10) - 1) / 10;
```

### 4.2 趋势方向规则

以下规则针对最新周 K，包括当前未完成周 K。

**强势上涨：**

同时满足：

1. MA20 > MA60。
2. MA60 > MA120。
3. MA20 斜率大于 0。
4. MA60 斜率大于 0。
5. ADX14 >= 25。
6. +DI > -DI。

**温和上涨：**

满足：

1. MA20 > MA60。
2. MA20 斜率大于 0。
3. 未满足强势上涨条件。

**强势下降：**

同时满足：

1. MA20 < MA60。
2. MA60 < MA120。
3. MA20 斜率小于 0。
4. MA60 斜率小于 0。
5. ADX14 >= 25。
6. -DI > +DI。

**温和下降：**

满足：

1. MA20 < MA60。
2. MA20 斜率小于 0。
3. 未满足强势下降条件。

**震荡：**

数据完整，但不满足以上四种趋势条件。

**数据不足：**

参与判断的关键指标不完整。

### 4.3 判断优先级

按照以下顺序：

1. 数据完整性检查。
2. 强势上涨。
3. 强势下降。
4. 温和上涨。
5. 温和下降。
6. 震荡。

以上规则是第一版的基础识别模型，不代表这些阈值已经被证明具有预测能力。

## 5. 趋势阶段识别

趋势阶段描述趋势当前的发展过程。

```ts
type TrendPhase =
  | "starting"
  | "accelerating"
  | "pullback"
  | "recovering"
  | "weakening"
  | "ending"
  | "ongoing"
  | "sideways"
  | "insufficient";
```

| 阶段         | 含义     |
| ------------ | -------- |
| starting     | 趋势启动 |
| accelerating | 趋势加速 |
| pullback     | 趋势回调 |
| recovering   | 趋势恢复 |
| weakening    | 趋势衰退 |
| ending       | 趋势结束 |
| ongoing      | 趋势延续 |
| sideways     | 震荡阶段 |
| insufficient | 数据不足 |

阶段以周 K 为主，日 K 用于辅助识别局部变化。

### 5.1 趋势启动

识别条件：

1. 前一周趋势方向不是 bullish 或 strong_bullish。
2. 当前周 MA20 > MA60。
3. 当前周 MA20 斜率大于 0。
4. 当前周收盘价高于 MA20。
5. 当前周收盘价高于过去20周最高收盘价（不包含当前周）。

满足全部条件，识别为 starting。

突破比较基准不包含当前周。

### 5.2 趋势加速

识别条件：

1. 当前趋势方向为 bullish 或 strong_bullish。
2. MA20 斜率大于 0。
3. 当前 MA20 斜率高于10周前的 MA20 斜率。
4. 当前收盘价高于 MA20。
5. ADX14 >= 20。

满足全部条件，识别为 accelerating。

### 5.3 趋势回调

识别条件：

1. 当前周趋势方向为 bullish 或 strong_bullish。
2. 当前周收盘价低于前一周收盘价。
3. 当前周收盘价仍高于 MA60。
4. 过去20周最高收盘价相对当前收盘价的回撤达到 3%。

满足全部条件，识别为 pullback。

### 5.4 趋势恢复

识别条件：

1. 当前周之前最近20个已完成周的 TrendState 中，至少存在一周 `phase = "pullback"`。
2. 当前周收盘价重新站上 MA20。
3. 当前周收盘价高于前一周收盘价。
4. MA20 斜率大于 0。

满足全部条件，识别为 recovering。

这里的20周窗口只查询当前观察周之前的已完成周，不包含当前正在判断的周。

### 5.5 趋势衰退

识别条件：

1. 前一周趋势方向为 bullish 或 strong_bullish。
2. 当前周收盘价低于 MA20。
3. ADX14 相比10周前下降。

满足全部条件，识别为 weakening。

原趋势方向统一使用前一周 TrendState，不允许跳过前一周，向更早历史寻找上涨状态。

### 5.6 趋势结束

识别条件：

1. 前一周趋势方向为 bullish 或 strong_bullish。
2. 当前周 MA20 < MA60。
3. 当前周 MA20 斜率小于 0。

满足全部条件，识别为 ending。

趋势结束表示原上涨趋势结构被破坏，不代表一定进入下跌趋势。

### 5.7 趋势延续

当趋势方向为以下状态之一：

- bullish
- strong_bullish
- bearish
- strong_bearish

但不满足 starting、accelerating、pullback、recovering、weakening、ending 时，阶段输出 ongoing。

### 5.8 震荡阶段

当趋势方向为 sideways 时，阶段输出 sideways。

### 5.9 数据不足

当趋势阶段依赖的关键指标或历史状态不足时，输出 insufficient。

### 5.10 阶段判断优先级

按照以下顺序：

1. 数据完整性检查。
2. ending。
3. starting。
4. pullback。
5. recovering。
6. accelerating。
7. weakening。
8. 根据趋势方向输出 ongoing 或 sideways。

每个观察日期只输出一个主要阶段。

## 6. 技术形态识别

第一版识别六类技术形态。

这些形态是待研究的候选假设，不预设它们一定有效。

### 6.1 均线收敛后突破

Pattern ID：

`MA_CONVERGENCE_BREAKOUT`

研究假设：

长期均线收敛后，价格向上突破，是否更容易形成持续上涨趋势？

识别条件：

1. 最近20根周 K 中，MA20 与 MA60 的相对偏离度曾经不超过 3%。
2. 当前周收盘价高于过去20周最高收盘价（不包含当前周）。
3. 当前周收盘价高于 MA20。
4. 当前周成交量高于过去20周平均成交量。

输出：

- MA 收敛程度。
- 突破价格。
- 突破幅度。
- 成交量比率。
- 形态触发日期。

### 6.2 长期震荡后的放量突破

Pattern ID：

`RANGE_VOLUME_BREAKOUT`

研究假设：

长期震荡区间出现放量突破后，是否更容易形成持续上涨趋势？

识别条件：

1. 最近20周最高价与最低价的区间幅度不超过 15%。
2. 当前周收盘价高于过去20周最高收盘价（不包含当前周）。
3. 当前周成交量高于过去20周平均成交量的 1.5 倍。
4. 当前周收盘价高于 MA20。

区间幅度：

```text
range_width =
  MAX(High20) / MIN(Low20) - 1
```

输出：

- range_width。
- 突破幅度。
- volume_ratio20。
- 突破触发日期。

### 6.3 上涨趋势中的缩量回调

Pattern ID：

`BULLISH_LOW_VOLUME_PULLBACK`

研究假设：

上涨趋势中缩量回调，是否比普通回调更容易恢复上涨？

识别条件：

1. 周 K 趋势方向为 bullish 或 strong_bullish。
2. 最近5根日 K 中，至少3根收盘价低于前一日收盘价。
3. 当前日 K 收盘价高于周 K MA60。
4. 最近5日平均成交量低于此前20日平均成交量的 80%。
5. 当前价格相对过去20日最高收盘价的回撤不超过 10%。

输出：

- 回调幅度。
- 5日平均成交量。
- 20日平均成交量。
- 成交量比率。
- 当前价格与 MA60 的偏离度。

该形态由日 K 识别，但依赖周 K 的当前趋势方向。

### 6.4 回调结束后的趋势恢复

Pattern ID：

`PULLBACK_TREND_RECOVERY`

研究假设：

上涨趋势中的回调结束后重新站上短期均线，是否更容易延续原趋势？

识别条件：

1. 周 K 趋势方向为 bullish 或 strong_bullish。
2. 最近20根日 K 中曾经满足缩量回调条件。
3. 当前日 K 收盘价重新站上 MA20。
4. 当前日 K 收盘价高于前一日收盘价。
5. 当前日 K 成交量高于过去5日平均成交量。

输出：

- 前期回调幅度。
- MA20 偏离度。
- 当前成交量比率。
- 恢复触发日期。

### 6.5 波动率收缩后的方向性扩张

Pattern ID：

`VOLATILITY_CONTRACTION_EXPANSION`

研究假设：

波动率收缩后出现向上扩张，是否更容易形成持续上涨趋势？

识别条件：

1. 当前日 K BOLL Width 低于当前日之前60个有效 BOLL Width 的20%分位数。
2. 当前日 K 收盘价高于过去20日最高收盘价（不包含当前日）。
3. 当前日 K 成交量高于过去20日平均成交量。
4. 当前日 K 收盘价高于 MA20。

**分位数计算规则：**

- 历史窗口为当前日之前60个有效 BOLL Width。
- 排除当前日 BOLL Width。
- 按数值升序排列。
- 使用线性插值计算20%分位数。
- 历史有效值不足60个时，不触发该形态。

线性插值公式：

```text
position = (n - 1) * p

lowerIndex = floor(position)
upperIndex = ceil(position)

result =
  values[lowerIndex]
  + (position - lowerIndex)
  * (values[upperIndex] - values[lowerIndex])
```

其中：

```text
n = 60
p = 0.2
```

输出：

- 当前 BOLL Width。
- 历史 BOLL Width 的20%分位数。
- 突破幅度。
- 成交量比率。

历史分位数只使用当前日期及之前的数据，且不包含当前值。

### 6.6 多周期趋势共振

Pattern ID：

`MULTI_PERIOD_BULLISH_ALIGNMENT`

研究假设：

日、周、月多个周期同时处于上涨状态，是否更容易形成持续上涨趋势？

识别条件：

1. 当前月 K 趋势方向为 bullish 或 strong_bullish。
2. 当前周 K 趋势方向为 bullish 或 strong_bullish。
3. 当前日 K 收盘价高于日 K MA20。
4. 当前日 K MA20 斜率大于 0。

日 K、周 K、月 K 均使用截至当前观察日期的最新数据，包含当前未完成周 K 和月 K。

输出：

- 月 K 趋势方向。
- 周 K 趋势方向。
- 日 K 均线状态。
- 多周期共振触发日期。

## 7. 形态事件与状态

技术形态识别采用事件记录方式。

```ts
type PatternStatus = "active" | "expired";
```

形态事件：

```ts
interface PatternEvent {
  id: string;
  code: string;
  patternId: string;
  period: "day" | "week" | "month";

  triggerDate: string;
  status: PatternStatus;

  values: Record<string, number | string | boolean | null>;

  conditions: {
    key: string;
    passed: boolean;
    actual: number | string | boolean | null;
    expected: string;
  }[];

  createdAt: string;
}
```

要求：

- 每次形态首次满足条件时产生事件。
- 形态持续满足条件时，不重复创建事件。
- 形态不再满足条件时，状态转为 expired。
- 再次满足条件时，可以产生新的事件。
- 每个事件保留触发时的特征快照。
- 不能使用未来数据修改触发时的特征快照。

第一版形态有效期规则：

- 日 K 形态：连续5个交易日不满足识别条件后过期。
- 周 K 形态：连续2个周 K 不满足识别条件后过期。
- 多周期共振：任一必要周期不再满足条件时过期。

当前未完成周 K、月 K 同样参与形态状态更新。

当前周期变化导致形态不再满足条件时，可以将其状态更新为 expired。

形态状态只表示当前是否仍满足识别规则，不代表未来表现好坏。

## 8. 趋势状态输出

```ts
interface TrendState {
  code: string;
  date: string;

  direction: TrendDirection;
  phase: TrendPhase;

  period: "week";

  values: {
    ma20: number | null;
    ma60: number | null;
    ma120: number | null;
    adx14: number | null;
    plusDI: number | null;
    minusDI: number | null;
    ma20Slope10: number | null;
    ma60Slope10: number | null;
  };
}
```

要求：

- 每个 ETF 每个观察周输出一条趋势状态。
- 当前未完成周 K 也需要输出当前趋势状态。
- direction 和 phase 分别保存。
- 不合并为单一趋势分数。
- 数据不足时使用 insufficient。
- 趋势状态必须保留判断所使用的指标快照。
- 当前未完成周的状态允许随日 K 更新。

对于当前未完成周，数据库中该周的 TrendState 采用更新方式维护，不重复创建多条相同日期的状态记录。

## 9. 核心接口

### 9.1 趋势识别

```ts
interface TrendService {
  identify(params: {
    code: string;
    klines: IndicatorInput[];
    indicators: IndicatorPoint[];
    features: FeaturePoint[];
  }): TrendState[];
}
```

输入为完整周 K，包括当前未完成周。

返回历史各周的趋势状态，以及当前最新周的状态。

历史计算必须遵守观察日期的数据边界。

### 9.2 形态识别

```ts
interface IdentifyPatternParams {
  code: string;

  dailyKlines: IndicatorInput[];
  weeklyKlines: IndicatorInput[];
  monthlyKlines: IndicatorInput[];

  dailyIndicators: IndicatorPoint[];
  weeklyIndicators: IndicatorPoint[];
  monthlyIndicators: IndicatorPoint[];

  dailyFeatures: FeaturePoint[];
  weeklyFeatures: FeaturePoint[];
  monthlyFeatures: FeaturePoint[];

  trendStates: TrendState[];
}

interface PatternService {
  identify(params: IdentifyPatternParams): PatternEvent[];
}
```

要求：

- 使用完整日 K、周 K、月 K 数据。
- 周 K、月 K 包含当前未完成周期。
- 不提供 completedWeeklyKlines 或 completedMonthlyKlines 专用参数。
- 不使用未来数据。
- 不计算未来收益。
- 不评价形态成功率。

### 9.3 配置

所有识别参数集中定义，并通过依赖注入传递：

```ts
export const PatternConfig = {
  trend: {
    adxStrongThreshold: 25,
    adxAccelerationThreshold: 20,
    slopeComparisonPeriod: 10,
  },

  phase: {
    pullbackThreshold: 0.03,
    pullbackLookbackWeeks: 20,
  },

  patterns: {
    maConvergence: {
      period: 20,
      maxDeviation: 0.03,
    },

    rangeBreakout: {
      period: 20,
      maxRangeWidth: 0.15,
      volumeRatio: 1.5,
    },

    lowVolumePullback: {
      pullbackDays: 5,
      minimumDownDays: 3,
      volumeRatio: 0.8,
      maxDrawdown: 0.1,
    },

    volatilityExpansion: {
      bollPeriod: 60,
      bollQuantile: 0.2,
      quantileMethod: "linear",
      excludeCurrentValue: true,
    },
  },
} as const;

export type PatternConfig = typeof PatternConfig;

interface PatternServiceOptions {
  config: PatternConfig;
}

class PatternService {
  constructor(options: PatternServiceOptions) {}
}

class TrendService {
  constructor(options: PatternServiceOptions) {}
}
```

所有规则阈值必须来自配置或本文件明确给出的固定定义，不允许开发阶段自行调整。

### 9.4 参数注入规则

`PatternService`、全部 Detector 和 `TrendService` 必须支持接收配置实例，不得在业务逻辑中直接读取全局配置。

- 正式识别使用默认 `PatternConfig`。
- Research Engine 的参数实验使用实验记录中保存的独立配置。
- 配置通过依赖注入传递，不允许修改全局配置对象。
- 同一次参数实验中的趋势识别和形态识别必须使用同一套配置。
- 参数实验产生的趋势状态、形态事件和后续 Outcome 不得写入正式 TrendState、PatternEvent 或 PatternOutcome。
- 参数实验结果必须与正式识别结果隔离存储。

## 10. 数据持久化

第一版持久化：

### TrendState

保存历史周 K 趋势状态。

字段：

- id
- code
- date
- direction
- phase
- values
- createdAt
- updatedAt

唯一约束：

`code + date`

当前未完成周的趋势状态通过相同唯一键更新。

### PatternEvent

保存历史形态事件。

字段：

- id
- code
- patternId
- period
- triggerDate
- status
- values
- conditions
- createdAt
- updatedAt

唯一约束：

`code + patternId + period + triggerDate`

不持久化完整 FeaturePoint 历史。

Monitor 查询当前趋势和形态时，读取最近一条趋势状态和仍有效的形态事件。

历史观察结果必须使用对应观察日期的输入重新计算，不能用当前状态覆盖历史状态。

## 11. 目录结构

```text
src/patterns/
├── config/
│   └── index.ts
├── services/
│   ├── trend.service.ts
│   └── pattern.service.ts
├── detectors/
│   ├── ma-convergence-breakout.ts
│   ├── range-volume-breakout.ts
│   ├── bullish-low-volume-pullback.ts
│   ├── pullback-trend-recovery.ts
│   ├── volatility-contraction-expansion.ts
│   └── multi-period-bullish-alignment.ts
├── repositories/
│   ├── trend.repository.ts
│   └── pattern.repository.ts
├── types/
│   └── index.ts
└── index.ts
```

## 12. 开发任务

### Task 1：基础类型和配置

- 创建 TrendDirection。
- 创建 TrendPhase。
- 创建 PatternEvent。
- 创建默认 PatternConfig 及其 TypeScript 类型。
- 创建 PatternServiceOptions。
- 创建统一输出类型。

### Task 2：趋势方向识别

- 实现强势上涨。
- 实现温和上涨。
- 实现震荡。
- 实现温和下降。
- 实现强势下降。
- 实现数据不足判断。
- 使用 Feature Engine 提供的 ma60_slope10。
- TrendService 通过构造函数接收 PatternConfig。

### Task 3：趋势阶段识别

- 实现趋势启动。
- 实现趋势加速。
- 实现趋势回调。
- 实现趋势恢复。
- 实现趋势衰退。
- 实现趋势结束。
- 实现趋势延续。
- 实现阶段优先级。
- 最近回调窗口固定为前20个已完成周。
- 原趋势方向固定读取前一周 TrendState。

### Task 4：技术形态识别

按以下顺序实现：

1. 均线收敛后突破。
2. 长期震荡后的放量突破。
3. 上涨趋势中的缩量回调。
4. 回调结束后的趋势恢复。
5. 波动率收缩后的方向性扩张。
6. 多周期趋势共振。

### Task 5：形态事件管理

- 形态首次触发创建事件。
- 持续满足条件不重复创建。
- 不再满足条件后过期。
- 再次触发创建新事件。
- 保存触发时的特征快照。
- 当前未完成周期发生变化时更新当前状态。

### Task 6：数据库和接口

- 创建 TrendState 表。
- 创建 PatternEvent 表。
- 实现 Repository。
- 实现历史趋势状态查询。
- 实现当前有效形态查询。
- 支持当前未完成周状态更新。

### Task 7：历史数据和周期聚合测试

- 验证日 K 聚合周 K。
- 验证日 K 聚合月 K。
- 验证当前未完成周参与计算。
- 验证当前未完成月参与计算。
- 验证历史观察日期不引用未来日 K。
- 验证当前周期更新后趋势状态同步更新。

### Task 8：算法测试

- 测试每一种趋势方向。
- 测试每一种趋势阶段。
- 测试六类技术形态。
- 测试形态触发和过期。
- 测试周期对齐。
- 测试最近20周回调窗口。
- 测试前一周趋势方向引用。
- 测试 BOLL Width 线性插值分位数。
- 测试分位数窗口排除当前值。
- 验证不存在未来数据引用。
- 验证配置注入不会修改默认 PatternConfig。
- 验证两个不同配置实例可以相互隔离运行。

## 13. 验收标准

1. 趋势方向和趋势阶段独立输出。
2. 周 K 为核心趋势判断周期。
3. 日 K 负责局部形态识别。
4. 月 K 负责长期趋势背景。
5. 当前未完成周 K、月 K 参与所有对应趋势和形态判断。
6. 不增加 isComplete 字段。
7. 不使用 completedWeeklyKlines、completedMonthlyKlines 作为专用输入。
8. 支持六类技术形态。
9. 每种形态都有明确、可测试的识别条件。
10. 每个识别结果可以解释具体触发原因。
11. 最近 pullback 窗口固定为当前观察周之前20个已完成周。
12. 原趋势方向固定使用前一周 TrendState。
13. 趋势阶段包含 ongoing。
14. BOLL Width 分位数使用前60个有效历史值，排除当前值，采用线性插值。
15. 历史观察日期只能使用当时已经产生的数据。
16. 当前未完成周期变化后，当前趋势和形态状态能够更新。
17. 不使用未来行情参与判断。
18. 不使用未来收益评价形态。
19. 不合并成单一趋势评分。
20. 历史趋势状态和形态事件可以查询。
21. PatternService、Detector 和 TrendService 支持配置依赖注入。
22. 参数实验配置不得修改全局 PatternConfig。
23. 所有识别规则通过自动化测试。

本模块完成后，系统可以识别 ETF 的趋势方向、趋势阶段和技术形态，为 Outcome Engine 和 Monitor 提供基础数据。
