# 06 — Research Engine

## 1. 模块目标

Research Engine 负责对历史技术形态及其未来表现进行统计研究。

核心研究问题：

**什么样的 ETF 技术形态更容易形成持续上涨趋势？**

输入：

- ETF 基础信息。
- 历史趋势状态。
- 历史 PatternEvent。
- PatternOutcome。
- 历史 K 线和指标特征。

输出：

- 形态表现统计。
- 收益分布。
- 持续上涨概率。
- 最大回撤分布。
- 上涨持续性分析。
- ETF 类别对比。
- 趋势环境对比。
- 参数组合对比。
- 历史研究报告。

Research Engine 不负责识别技术形态，也不重新计算未来表现。

## 2. 设计原则

### 2.1 研究结果必须可追溯

每个研究结果必须能够追溯到：

- 使用的 ETF 范围。
- 使用的形态类型。
- 使用的观察窗口。
- 使用的 Outcome 指标。
- 使用的参数配置。
- 使用的历史时间范围。
- 实际参与统计的样本数量。

不能只输出一个成功率或收益率。

### 2.2 不把历史表现等同于未来收益

研究结果用于发现历史规律，不代表未来一定重复。

必须同时展示：

- 样本数量。
- 成功率。
- 收益分布。
- 最大回撤。
- 持续性。
- 不同时间区间的表现。

### 2.3 区分形态识别和形态评价

Pattern Engine 负责回答：

某个日期是否出现了某种技术形态？

Outcome Engine 负责回答：

这个形态出现之后，未来表现如何？

Research Engine 负责回答：

这类形态在历史上整体表现如何？

三者职责不能混合。

### 2.4 研究使用历史数据

研究结果必须基于完整的历史样本。

对于历史日期 T 的形态事件：

- 形态识别只能使用 T 日及之前的数据。
- Outcome 只能使用 T 日之后的数据。
- 不得使用未来表现反向修改形态识别结果。

### 2.5 研究参数不直接影响生产识别

Research Engine 可以比较不同识别参数的历史表现。

但参数比较结果不能自动修改 Pattern Engine 的正式配置。

正式参数变更由用户确认后修改代码和配置。

## 3. 研究对象

第一版研究对象包括：

### 3.1 ETF

支持：

- 单只 ETF。
- 全部研究池 ETF。
- 按 ETF 分类筛选。

ETF 分类直接使用 Data Engine 提供的 category。

不在 Research Engine 重新分类。

### 3.2 技术形态

第一版支持六种形态：

| Pattern ID                       | 名称                     |
| -------------------------------- | ------------------------ |
| MA_CONVERGENCE_BREAKOUT          | 均线收敛后突破           |
| RANGE_VOLUME_BREAKOUT            | 长期震荡后的放量突破     |
| BULLISH_LOW_VOLUME_PULLBACK      | 上涨趋势中的缩量回调     |
| PULLBACK_TREND_RECOVERY          | 回调结束后的趋势恢复     |
| VOLATILITY_CONTRACTION_EXPANSION | 波动率收缩后的方向性扩张 |
| MULTI_PERIOD_BULLISH_ALIGNMENT   | 多周期趋势共振           |

### 3.3 趋势环境

支持按触发日的趋势方向和阶段分组：

趋势方向：

- strong_bullish
- bullish
- sideways
- bearish
- strong_bearish

趋势阶段：

- starting
- accelerating
- pullback
- recovering
- weakening
- ending
- ongoing
- sideways

数据不足的样本不参与对应分组统计。

趋势环境关联规则：

每个 PatternEvent 的趋势方向和阶段，采用触发日当天或之前最近一条 TrendState。

```text
TrendState.date <= PatternEvent.triggerDate
```

按日期倒序取第一条。

这样可以兼容周趋势数据：如果触发日没有对应日期的周趋势记录，就使用之前最近一条可用趋势状态。

禁止使用触发日之后的 TrendState，避免未来数据泄漏。

### 3.4 未来表现窗口

固定支持：

- 5D
- 10D
- 20D
- 40D
- 60D

不同窗口独立统计。

不得将不同窗口的指标混合计算。

## 4. 研究维度

### 4.1 形态样本统计

每种形态至少统计：

- 形态出现次数。
- 涉及 ETF 数量。
- 涉及 ETF 类别数量。
- 有效 Outcome 数量。
- 不完整 Outcome 数量。
- 首次出现日期。
- 最近出现日期。

### 4.2 收益表现

分别统计每个观察窗口：

- 平均未来收益率。
- 中位数未来收益率。
- 收益率标准差。
- 正收益比例。
- 25% 分位数。
- 75% 分位数。
- 最佳收益。
- 最差收益。

公式：

```text
meanReturn =
  SUM(return_i) / sampleCount
```

中位数：

```text
medianReturn =
  median(return_1 ... return_n)
```

正收益比例：

```text
positiveRate =
  COUNT(return_i > 0) / sampleCount
```

分位数统一采用线性插值算法。

### 4.3 持续上涨表现

分别统计20D、40D、60D：

- sustained_uptrend 数量。
- sustained_uptrend 比例。
- positive 数量。
- negative 数量。
- sideways 数量。
- 平均正收益交易日占比。
- 达到3%收益目标比例。
- 达到5%收益目标比例。
- 达到10%收益目标比例。
- 达到目标收益的平均时间。

持续上涨比例：

```text
sustainedUptrendRate =
  sustainedUptrendCount / validSampleCount
```

### 4.4 风险表现

分别统计：

- 平均最大有利变动。
- 中位数最大有利变动。
- 平均最大不利变动。
- 中位数最大不利变动。
- 最大不利变动的10%分位数。
- 最大不利变动的90%分位数。
- 最大回撤超过3%的比例。
- 最大回撤超过5%的比例。
- 最大回撤超过10%的比例。

最大不利变动为负数。

例如：

```text
maxAdverseExcursion = -0.05
```

表示观察窗口内最大不利变动为 -5%。

### 4.5 持续性表现

统计：

- 正收益交易日占比的平均值。
- 正收益交易日占比的中位数。
- 达到3%收益所需交易日的平均值。
- 达到5%收益所需交易日的平均值。
- 达到10%收益所需交易日的平均值。
- 最高价出现时间的平均值。
- 最高价出现时间的中位数。

未达到目标收益的样本不参与对应触达时间统计，但必须单独展示未触达数量。

### 4.6 趋势环境对比

按触发日的趋势方向和阶段分组。

例如：

同一种形态在以下环境中的表现：

- 强势上涨 + 趋势加速。
- 温和上涨 + 趋势回调。
- 震荡 + 趋势启动。
- 温和下降 + 趋势恢复。

用于研究：

同一种技术形态，在不同市场环境下是否具有不同表现。

### 4.7 ETF 类别对比

按 ETF category 分组。

例如：

- 科技类 ETF。
- 医药类 ETF。
- 消费类 ETF。
- 红利类 ETF。
- 黄金类 ETF。
- 海外市场 ETF。

用于研究：

某种技术形态是否只在部分 ETF 类别中表现较好。

### 4.8 参数对比

支持比较 Pattern Engine 的不同参数组合。

例如：

- 均线收敛阈值：2%、3%、5%。
- 放量倍数：1.2、1.5、2.0。
- 回调幅度：3%、5%、8%。
- BOLL Width 分位数：10%、20%、30%。

参数对比属于独立研究实验。

不修改现有 Pattern Engine 配置，不影响正式形态识别结果。

## 5. 样本筛选规则

### 5.1 基础样本

一个有效研究样本必须满足：

1. 存在有效 PatternEvent。
2. 存在对应 PatternOutcome。
3. 对应观察窗口完整。
4. 相关指标不为空。
5. 触发日期和 ETF 代码有效。

### 5.2 不完整样本

不完整 Outcome 不参与对应观察窗口的统计。

但必须记录：

- 不完整样本数量。
- 不完整原因。
- 当前数据截至日期。

不同窗口独立判断。

例如：

同一事件：

- 5D 完整。
- 10D 完整。
- 20D 完整。
- 40D 不完整。
- 60D 不完整。

则可以参与5D、10D、20D统计，不能参与40D、60D统计。

### 5.3 重叠样本

同一 ETF、同一形态可能在不同时间重复出现。

第一版同时提供两种统计口径：

**全部样本：**

所有有效形态事件均参与统计。

**非重叠样本：**

不直接使用 `OutcomeOverlap.overlapsPreviousSamePattern60D` 判断，该字段只描述当前事件与前一个事件的关系。

统一算法：

1. 按 ETF + 形态分组。
2. 组内按触发日期升序排列。
3. 第一个事件直接保留。
4. 后续事件与最近一个被保留事件比较。
5. 间隔超过60个有效交易日时保留，否则剔除。
6. 被剔除事件不能成为下一次间隔计算的基准。
7. 使用对应 ETF 日 K 的交易日索引计算间隔，不使用自然日。

示例：

| 事件 | 距离最近保留事件 | 处理 |
| ---- | ---------------: | ---- |
| A | - | 保留 |
| B | 20个交易日 | 剔除 |
| C | 45个交易日 | 剔除 |
| D | 61个交易日 | 保留 |
| E | 30个交易日 | 剔除 |

其中 B、C、D 的间隔均相对于最近一个被保留事件 A，E 的间隔相对于最近保留事件 D。

不同形态之间不进行重叠剔除。

不同 ETF 之间不进行重叠剔除。

两种统计结果必须分别展示，不得混用。

### 5.4 样本数量

每组研究结果必须显示有效样本数量。

样本数量分级：

| 样本数    | 级别         |
| --------- | ------------ |
| 小于10    | insufficient |
| 10–29     | low          |
| 30–99     | medium       |
| 100及以上 | high         |

样本级别只表示统计样本数量，不代表研究结论可靠程度。

## 6. 统计方法

### 6.1 基础统计

统一使用以下统计方法：

- count
- mean
- median
- standard deviation
- min
- max
- quantile

标准差使用样本标准差：

```text
sampleStd =
  sqrt(
    SUM((x_i - mean)^2) / (n - 1)
  )
```

样本数量小于2时，标准差返回 null。

### 6.2 分位数

使用线性插值算法：

```text
position = (n - 1) * p

lowerIndex = floor(position)
upperIndex = ceil(position)

result =
  values[lowerIndex]
  + (position - lowerIndex)
  * (values[upperIndex] - values[lowerIndex])
```

输入数组必须先按数值升序排列。

### 6.3 置信区间

第一版对以下比例指标计算95% Wilson 置信区间：

- 正收益比例。
- 持续上涨比例。
- 目标收益触达比例。
- 回撤约束比例。

Wilson 区间：

```text
p = successes / n
z = 1.96

denominator = 1 + z² / n

center =
  (p + z² / (2 * n)) / denominator

margin =
  z * sqrt(
    p * (1 - p) / n
    + z² / (4 * n²)
  ) / denominator

lower = center - margin
upper = center + margin
```

样本数小于10时仍计算区间，但标记样本级别为 insufficient。

Wilson 区间只反映比例估计的不确定性，不解决重叠事件、ETF 之间相关性和历史样本偏差问题。

### 6.4 不计算综合评分

第一版不建立统一的形态评分。

不把收益、回撤、成功率等不同指标强行加权为一个数字。

研究结果通过多个指标并列展示。

## 7. 参数实验

### 7.1 实验目标

支持验证不同形态识别参数对历史研究结果的影响。

例如：

比较不同均线收敛阈值：

```text
MA convergence:
  2%
  3%
  5%
```

比较不同放量倍数：

```text
Volume ratio:
  1.2
  1.5
  2.0
```

### 7.2 实验规则

每次参数实验必须保存：

- 实验名称。
- 形态 ID。
- 参数组合。
- ETF 范围。
- 历史时间范围。
- 观察窗口。
- 样本统计结果。
- 实验创建时间。

参数实验必须使用历史行情重新执行对应形态识别，再计算对应 Outcome。

不得直接修改正式 PatternEvent。

不得将参数实验结果写入正式 PatternEvent 或 PatternOutcome。

### 7.3 实验结果比较

同一个实验组下：

- 不同参数组合独立计算。
- 样本量单独记录。
- 收益表现独立统计。
- 持续上涨比例独立统计。
- 回撤表现独立统计。

不得只按收益率排序后宣称最优参数。

必须同时展示样本数量和风险表现。

### 7.4 参数实验数据范围

第一版只支持单个形态的参数实验。

不支持多个形态参数的任意组合搜索。

不支持自动参数优化。

不支持机器学习训练。

## 8. 研究任务

每次研究作为一个独立 ResearchRun。

### 8.1 研究配置

```ts
interface ResearchConfig {
  name: string;

  patternIds: string[];

  etfCodes?: string[];
  categories?: string[];

  startDate?: string;
  endDate?: string;

  windows: Array<5 | 10 | 20 | 40 | 60>;

  sampleMode: "all" | "non_overlapping";

  groupBy: Array<"pattern" | "category" | "direction" | "phase">;
}
```

规则：

- patternIds 必填。
- windows 必填。
- sampleMode 必填。
- groupBy 必填。
- etfCodes 和 categories 同时提供时取交集。
- startDate 和 endDate 不提供时，使用全部可用历史数据。
- 研究日期范围按形态触发日期筛选。
- 结束日期不能晚于当前可用数据日期。

### 8.2 研究执行流程

```text
ResearchConfig
    |
    v
筛选 PatternEvent
    |
    v
关联 PatternOutcome
    |
    v
按观察窗口筛选完整样本
    |
    v
按 sampleMode 处理样本
    |
    v
按 groupBy 分组
    |
    v
计算统计指标
    |
    v
生成 ResearchResult
    |
    v
保存 ResearchRun
```

### 8.3 研究结果

每个研究分组输出：

- 分组维度。
- 分组名称。
- 总事件数量。
- 有效样本数量。
- 不完整样本数量。
- 样本级别。
- 观察窗口。
- 收益统计。
- 持续上涨统计。
- 风险统计。
- 持续性统计。
- Wilson 置信区间。

## 9. 研究结果数据结构

```ts
interface ResearchGroupResult {
  groupKey: string;
  groupValue: string;

  patternId: string;
  window: 5 | 10 | 20 | 40 | 60;

  eventCount: number;
  validSampleCount: number;
  incompleteSampleCount: number;

  sampleLevel: "insufficient" | "low" | "medium" | "high";

  returnStats: {
    mean: number | null;
    median: number | null;
    std: number | null;
    min: number | null;
    max: number | null;
    q25: number | null;
    q75: number | null;
    positiveRate: number | null;
    positiveRateCI: [number, number] | null;
  };

  sustainedStats: {
    count: number;
    rate: number | null;
    rateCI: [number, number] | null;

    positiveCount: number;
    positiveRate: number | null;
    negativeCount: number;
    negativeRate: number | null;
    sidewaysCount: number;
    sidewaysRate: number | null;
  };

  targetStats: {
    gain3ReachedCount: number;
    gain3Rate: number | null;
    gain3RateCI: [number, number] | null;
    gain3MissedCount: number;

    gain5ReachedCount: number;
    gain5Rate: number | null;
    gain5RateCI: [number, number] | null;
    gain5MissedCount: number;

    gain10ReachedCount: number;
    gain10Rate: number | null;
    gain10RateCI: [number, number] | null;
    gain10MissedCount: number;
  };

  riskStats: {
    meanMfe: number | null;
    medianMfe: number | null;
    meanMae: number | null;
    medianMae: number | null;
    maeQ10: number | null;
    maeQ90: number | null;

    drawdown3Rate: number | null;
    drawdown3RateCI: [number, number] | null;
    drawdown5Rate: number | null;
    drawdown5RateCI: [number, number] | null;
    drawdown10Rate: number | null;
    drawdown10RateCI: [number, number] | null;
  };

  durationStats: {
    meanPositiveDayRatio: number | null;
    medianPositiveDayRatio: number | null;

    meanGain3Days: number | null;
    meanGain5Days: number | null;
    meanGain10Days: number | null;

    meanMaxHighDay: number | null;
    medianMaxHighDay: number | null;
  };

  sampleEventIds: string[];
}
```

以上结果中的比例均使用小数形式。

没有有效样本时，统计值为 null，不返回0。

统计规则：

- 比例统计只使用对应窗口完整的有效样本。
- 目标触达率的分母为对应窗口有效样本数。
- 未触达数量只统计完整观察窗口内未达到目标的事件。
- Wilson 区间使用目标触达数量和有效样本数量计算。
- MAE 分位数使用对应窗口有效样本计算。
- 最高价出现时间只使用具有有效 maxHighDay 的样本。
- `sampleEventIds` 保存实际参与当前分组统计的全部 PatternEvent.id，不能只保存样本数量。
- 数据库 ResearchResult.result 保存完整 ResearchGroupResult 结构。

## 10. 数据库设计

创建以下数据表。

### ResearchRun

保存研究任务。

字段：

| 字段        | 类型      | 说明     |
| ----------- | --------- | -------- |
| id          | String    | 主键     |
| name        | String    | 研究名称 |
| config      | Json      | 研究配置 |
| status      | String    | 任务状态 |
| startedAt   | DateTime? | 开始时间 |
| completedAt | DateTime? | 完成时间 |
| error       | String?   | 错误信息 |
| createdAt   | DateTime  | 创建时间 |

任务状态：

- pending
- running
- completed
- failed

### ResearchResult

保存研究分组统计结果。

字段：

| 字段          | 类型     | 说明             |
| ------------- | -------- | ---------------- |
| id            | String   | 主键             |
| researchRunId | String   | 关联 ResearchRun |
| groupKey      | String   | 分组字段         |
| groupValue    | String   | 分组值           |
| patternId     | String   | 形态 ID          |
| window        | Int      | 观察窗口         |
| result        | Json     | 完整统计结果     |
| createdAt     | DateTime | 创建时间         |

### ResearchExperiment

保存参数实验。

字段：

| 字段        | 类型      | 说明     |
| ----------- | --------- | -------- |
| id          | String    | 主键     |
| name        | String    | 实验名称 |
| patternId   | String    | 形态 ID  |
| config      | Json      | 实验配置 |
| status      | String    | 实验状态 |
| result      | Json?     | 实验结果 |
| createdAt   | DateTime  | 创建时间 |
| completedAt | DateTime? | 完成时间 |
| error       | String?   | 错误信息 |

第一版不需要单独建立参数组合表。

实验的参数组合和对应统计结果统一保存在 config 和 result 中。

## 11. 核心接口

### 11.1 创建研究

```ts
interface ResearchService {
  create(config: ResearchConfig): Promise<ResearchRun>;
}
```

### 11.2 执行研究

```ts
interface ResearchService {
  execute(researchRunId: string): Promise<ResearchResult[]>;
}
```

### 11.3 查询研究

```ts
interface ResearchService {
  findRun(researchRunId: string): Promise<ResearchRun | null>;

  findResults(researchRunId: string): Promise<ResearchGroupResult[]>;
}
```

### 11.4 参数实验

```ts
interface CreateExperimentParams {
  name: string;
  patternId: string;
  etfCodes?: string[];
  categories?: string[];
  startDate?: string;
  endDate?: string;
  windows: Array<5 | 10 | 20 | 40 | 60>;
  sampleMode: "all" | "non_overlapping";
  parameterSets: Record<
    string,
    Record<string, number | string | boolean>
  >[];
}

interface ResearchExperimentResult {
  experimentId: string;
  patternId: string;
  parameterResults: Array<{
    parameterSet: Record<string, number | string | boolean>;
    groups: ResearchGroupResult[];
  }>;
}

interface ResearchExperimentService {
  create(params: CreateExperimentParams): Promise<ResearchExperiment>;

  execute(experimentId: string): Promise<ResearchExperimentResult>;
}
```

实验执行流程：

```text
读取实验参数
  -> 使用实验参数重新识别历史趋势
  -> 使用实验参数重新识别历史形态
  -> 重新计算形态未来表现
  -> 执行研究统计
  -> 保存实验结果
```

要求：

- 每个 parameterSet 独立执行。
- 实验过程中重新识别历史形态。
- 每组参数分别计算未来表现。
- 保存每组参数的样本数和研究指标。
- 不修改正式形态事件和 Outcome。
- 不修改全局 PatternConfig。
- 同一次实验中的趋势识别和形态识别必须使用同一套实验配置。
- 参数实验结果写入 ResearchExperiment.result，不得写入正式 TrendState、PatternEvent 或 PatternOutcome。

## 12. 目录结构

```text
src/research/
├── config/
│   └── index.ts
├── services/
│   ├── research.service.ts
│   └── experiment.service.ts
├── calculators/
│   ├── basic-stats.calculator.ts
│   ├── return-stats.calculator.ts
│   ├── risk-stats.calculator.ts
│   ├── duration-stats.calculator.ts
│   └── confidence-interval.calculator.ts
├── filters/
│   ├── sample.filter.ts
│   └── overlap.filter.ts
├── repositories/
│   ├── research.repository.ts
│   └── experiment.repository.ts
├── types/
│   └── index.ts
└── index.ts
```

## 13. 开发任务

### Task 1：基础类型和配置

- 创建 ResearchConfig。
- 创建 ResearchGroupResult。
- 创建 ResearchRun。
- 创建 ResearchExperiment。
- 创建 CreateExperimentParams。
- 创建 ResearchExperimentResult。
- 固定统计指标定义。

### Task 2：样本筛选

- 根据形态筛选事件。
- 根据 ETF 范围筛选。
- 根据类别筛选。
- 根据日期范围筛选。
- 根据观察窗口筛选完整 Outcome。
- 实现全部样本模式。
- 实现非重叠样本模式。
- 非重叠样本以最近一个被保留事件为基准。
- 使用 ETF 有效日 K 索引计算事件间隔。

### Task 3：基础统计

- 实现 count。
- 实现 mean。
- 实现 median。
- 实现样本标准差。
- 实现 min/max。
- 实现线性插值分位数。

### Task 4：收益和持续性统计

- 实现收益分布。
- 实现正收益比例。
- 实现持续上涨比例。
- 实现目标收益触达比例。
- 实现目标收益触达时间。
- 实现正收益交易日占比统计。
- 实现 Outcome 标签数量与比例统计。
- 实现目标收益触达和未触达数量统计。

### Task 5：风险统计

- 实现 MFE 统计。
- 实现 MAE 统计。
- 实现 MAE 10% 和 90% 分位数。
- 实现回撤阈值统计。
- 实现 Wilson 置信区间。

### Task 6：分组研究

- 按形态分组。
- 按 ETF 类别分组。
- 按趋势方向分组。
- 按趋势阶段分组。
- 支持多个分组维度组合。
- 关联触发日当天或之前最近一条 TrendState。
- 保存每个分组实际参与统计的 sampleEventIds。

### Task 7：研究任务管理

- 创建 ResearchRun。
- 执行研究任务。
- 保存 ResearchResult。
- 查询研究状态。
- 查询研究结果。

### Task 8：参数实验

- 创建参数实验。
- 支持单形态多个参数组合。
- 独立执行历史形态识别。
- 独立计算每组 Outcome。
- 保存参数组合和统计结果。
- 不影响正式识别结果。
- 实现 execute(experimentId)。
- 使用注入的 PatternConfig 执行趋势和形态识别。
- 禁止参数实验写入正式 TrendState、PatternEvent 和 PatternOutcome。

### Task 9：自动化测试

- 测试基础统计公式。
- 测试分位数。
- 测试 Wilson 置信区间。
- 测试样本筛选。
- 测试非重叠样本。
- 测试多维分组。
- 测试不完整 Outcome 排除。
- 测试参数实验与正式数据隔离。
- 测试参数注入不会修改全局 PatternConfig。
- 测试趋势状态关联不使用触发日之后的数据。
- 测试连续剔除事件后的非重叠基准。
- 测试 sampleEventIds 与实际有效样本一致。
- 测试空样本处理。
- 测试统计结果可追溯性。

## 14. 验收标准

1. 支持六种技术形态的历史研究。
2. 支持5D、10D、20D、40D、60D观察窗口。
3. 支持全部样本和非重叠样本两种口径。
4. 支持按 ETF、类别、趋势方向、趋势阶段筛选。
5. 支持多个维度组合分组。
6. 趋势方向和阶段使用触发日当天或之前最近一条 TrendState。
7. 非重叠样本以最近一个被保留事件为基准。
8. 每个分组保存实际参与的 sampleEventIds。
9. 计算收益率均值、中位数、标准差和分位数。
10. 计算正收益比例和持续上涨比例。
11. 计算 Outcome 各标签数量与比例。
12. 计算最大有利变动和最大不利变动统计。
13. 计算 MAE 10% 和 90% 分位数。
14. 计算目标收益触达、未触达、比例和触达时间。
15. 计算回撤阈值统计。
16. 比例指标支持 Wilson 95% 置信区间。
17. 每个结果显示有效样本数量。
18. 不完整 Outcome 不参与对应窗口统计。
19. 空样本统计结果使用 null。
20. 支持参数实验及独立执行入口。
21. 参数注入不修改全局配置。
22. 参数实验不修改正式 TrendState、PatternEvent 和 PatternOutcome。
23. 不生成综合形态评分。
24. 研究结果可追溯到具体历史事件。
25. 研究任务可以保存、查询和重复执行。
26. 所有统计公式通过自动化测试。

本模块完成后，系统可以系统性地比较不同 ETF 技术形态的历史表现，发现值得进一步研究的上涨趋势特征，为 Monitor 提供研究依据。
