# 05 — Outcome Engine

## 1. 模块目标

Outcome Engine 负责评估技术形态触发之后，ETF 在未来一段时间内的实际表现。

核心研究问题：

**某种技术形态出现之后，是否更容易形成持续上涨趋势？**

Outcome Engine 将 Pattern Engine 产生的形态事件与未来行情关联，计算未来收益、最大有利变动、最大不利变动、上涨持续时间和趋势延续情况。

输出标准化的未来表现标签，供 Research Engine 进行统计分析。

本模块只负责计算和记录未来表现，不负责判断形态是否有效。

## 2. 设计原则

### 2.1 严格隔离未来数据

形态触发日为 T。

- Pattern Engine 只能使用 T 日及之前的数据。
- Outcome Engine 可以使用 T 日之后的数据。
- 未来数据只允许进入 Outcome Engine。
- 未来表现不得回流到 Indicator Engine、Feature Engine、Pattern Engine。
- Monitor 不得使用 Outcome 数据判断当前趋势。

### 2.2 统一价格口径

Data Engine 提供的 ETF 日 K 固定使用前复权价格。

Outcome Engine 统一使用前复权日 K 计算未来表现。

价格字段：

- Open
- High
- Low
- Close

所有收益率均以小数形式保存，不进行百分数转换和四舍五入。

### 2.3 形态触发日作为观察起点

形态触发日为 T。

T 日收盘价作为收益计算基准价：

```text
basePrice = Close(T)
```

未来观察从 T+1 开始。

不将 T 日已经发生的涨跌计入未来收益。

### 2.4 多维度评估

不能只用未来收益率判断形态是否有效。

至少同时评估：

1. 未来收益。
2. 最大有利变动。
3. 最大不利变动。
4. 上涨持续时间。
5. 达到收益阈值所需时间。
6. 未来趋势是否持续。

### 2.5 不预测未来

Outcome Engine 只对已经发生的历史行情进行计算。

当前最新形态如果没有足够的未来数据，则暂不生成完整 Outcome。

## 3. 观察窗口

第一版固定五种未来观察窗口：

| 窗口 | 交易日数量 | 用途       |
| ---- | ---------: | ---------- |
| 5D   |          5 | 短期表现   |
| 10D  |         10 | 短中期表现 |
| 20D  |         20 | 中期表现   |
| 40D  |         40 | 中长期表现 |
| 60D  |         60 | 长期表现   |

窗口均从 T+1 开始计算。

例如：

形态触发日为 2026-01-05，20D 窗口表示该日之后的20个有效交易日。

不使用自然日计算观察窗口。

## 4. 基础收益指标

### 4.1 未来收盘收益率

计算公式：

```text
futureReturn(N) =
  Close(T+N) / Close(T) - 1
```

分别计算：

- return5D
- return10D
- return20D
- return40D
- return60D

### 4.2 未来最高收益率

观察窗口内最高价相对触发日收盘价的最大涨幅：

```text
maxFavorableExcursion(N) =
  MAX(High(T+1 ... T+N)) / Close(T) - 1
```

用于衡量形态触发后，价格曾经提供过多大的上涨空间。

### 4.3 未来最大不利变动

观察窗口内最低价相对触发日收盘价的最大跌幅：

```text
maxAdverseExcursion(N) =
  MIN(Low(T+1 ... T+N)) / Close(T) - 1
```

该值通常小于或等于0。

用于衡量形态触发后可能经历的最大下行幅度。

### 4.4 未来最高价出现时间

记录观察窗口内最高价首次出现的交易日序号：

```text
maxHighDay(N)
```

例如：

20D 窗口中，最高价首次出现在 T+8，则结果为8。

### 4.5 未来最低价出现时间

记录观察窗口内最低价首次出现的交易日序号：

```text
minLowDay(N)
```

例如：

20D 窗口中，最低价首次出现在 T+3，则结果为3。

如果最高价或最低价出现多次，取最早出现的交易日。

## 5. 持续上涨评估

Outcome Engine 需要区分短期上涨和持续上涨。

第一版采用以下固定标签。

### 5.1 上涨标签

每个观察窗口分别计算：

```text
isPositive(N) =
  futureReturn(N) > 0
```

收盘收益率大于0，标记为上涨。

### 5.2 达到目标收益标签

固定三个收益阈值：

| 标签       | 收益阈值 |
| ---------- | -------: |
| gain_3pct  |       3% |
| gain_5pct  |       5% |
| gain_10pct |      10% |

判断：

```text
reachedGainThreshold(N, threshold) =
  MAX(High(T+1 ... T+N)) / Close(T) - 1 >= threshold
```

分别记录是否达到目标，以及首次达到目标的交易日序号。

例如：

20D 内首次达到5%涨幅发生在 T+7，则：

```text
gain5Reached20D = true
gain5Days20D = 7
```

如果窗口内始终没有达到，记录：

```text
gain5Reached20D = false
gain5Days20D = null
```

### 5.3 回撤约束

固定三个最大回撤观察阈值：

| 标签           | 回撤阈值 |
| -------------- | -------: |
| drawdown_3pct  |      -3% |
| drawdown_5pct  |      -5% |
| drawdown_10pct |     -10% |

判断：

```text
withinDrawdownThreshold(N, threshold) =
  MIN(Low(T+1 ... T+N)) / Close(T) - 1 >= threshold
```

例如：

20D 窗口内最低价跌幅没有超过5%，则：

```text
withinDrawdown5Pct20D = true
```

### 5.4 持续上涨标签

第一版定义：

**20D 持续上涨：**

同时满足：

1. 20D 未来收盘收益率 >= 5%。
2. 20D 最大不利变动 >= -5%。

**40D 持续上涨：**

同时满足：

1. 40D 未来收盘收益率 >= 8%。
2. 40D 最大不利变动 >= -8%。

**60D 持续上涨：**

同时满足：

1. 60D 未来收盘收益率 >= 10%。
2. 60D 最大不利变动 >= -10%。

标签：

```ts
type OutcomeLabel =
  | "sustained_uptrend"
  | "positive"
  | "negative"
  | "sideways"
  | "insufficient";
```

判定优先级：

1. 符合对应窗口持续上涨条件：sustained_uptrend。
2. 收益率大于0：positive。
3. 收益率小于或等于0，且最大有利变动小于3%：negative。
4. 其他情况：sideways。
5. 窗口数据不足：insufficient。

注意：标签是历史研究用的统计定义，不代表交易建议，也不代表未来一定能够重复。

## 6. 上涨持续时间

计算观察窗口内，价格相对触发日收盘价保持在上涨区间的持续时间。

第一版定义：

```text
positiveDays(N) =
  COUNT(Close(T+i) > Close(T))
```

其中 i 从1到N。

同时记录：

```text
positiveDayRatio(N) =
  positiveDays(N) / N
```

例如：

20D 窗口中，有13个交易日收盘价高于触发日收盘价：

```text
positiveDays20D = 13
positiveDayRatio20D = 0.65
```

该指标用于衡量上涨状态在观察窗口内的占比。

## 7. 数据边界与缺失处理

### 7.1 有效交易日

观察窗口按照 ETF 实际存在的有效日 K 计算。

不使用自然日补齐。

### 7.2 停牌和缺失数据

- 如果某个交易日没有日 K，该日不计入观察窗口。
- 如果某只 ETF 后续没有足够的有效日 K，则对应窗口标记为 insufficient。
- 不对缺失价格进行插值。
- 不使用其他 ETF 的行情补齐。
- 不将缺失数据解释为价格不变。

### 7.3 窗口完整性

只有取得完整 N 个未来有效交易日，才生成对应窗口的完整 Outcome。

例如：

20D 只有18个有效交易日时：

- 5D：可以计算。
- 10D：可以计算。
- 20D：insufficient。
- 40D：insufficient。
- 60D：insufficient。

### 7.4 右删失

当前历史数据末尾的形态事件可能没有足够未来行情。

这类事件不删除，保留事件记录，但对应未完成窗口不生成完整表现标签。

不使用部分窗口数据冒充完整窗口。

### 7.5 价格异常

如果出现以下情况，对应事件的 Outcome 计算失败：

- 收盘价小于或等于0。
- 最高价低于最低价。
- 缺少计算所需的价格字段。
- 价格数据不符合 K 线基本约束。

Data Engine 应负责基础数据校验，Outcome Engine 仍需对计算输入做必要检查。

## 8. 重叠形态事件处理

同一 ETF、同一种形态可能在相邻交易日连续触发。

如果直接将所有事件视为独立样本，会造成样本重复和统计偏差。

第一版采用以下规则：

1. Pattern Engine 负责形态事件的首次触发和持续状态管理。
2. 同一形态持续满足条件时，不重复创建事件。
3. 形态过期后再次触发，创建新的事件。
4. Outcome Engine 对每个独立事件分别计算未来表现。
5. 不删除重叠事件。
6. Outcome 记录保留事件之间的时间间隔，供 Research Engine 分组分析。

增加字段：

```ts
interface OutcomeOverlap {
  previousSamePatternTriggerDate: string | null;
  daysSincePreviousSamePattern: number | null;
  overlapsPreviousSamePattern20D: boolean;
  overlapsPreviousSamePattern60D: boolean;
}
```

判断：

```text
overlapsPreviousSamePattern20D =
  daysSincePreviousSamePattern <= 20
```

```text
overlapsPreviousSamePattern60D =
  daysSincePreviousSamePattern <= 60
```

这里的间隔使用有效交易日数量。

Research Engine 可以分别统计全部样本和非重叠样本，避免只依赖高度相关的重复事件得出结论。

`OutcomeOverlap` 只描述当前事件与同 ETF、同形态的前一个事件之间的关系。

该字段不得直接用于 Research Engine 的非重叠样本筛选。其原因是非重叠样本必须以“最近一个被保留事件”为比较基准；如果前一个事件已经在非重叠筛选中被剔除，该事件不能成为下一次间隔判断的基准。

非重叠样本的最终算法由 Research Engine 负责实现，并必须使用 ETF 的有效日 K 交易日索引计算间隔。

## 9. Outcome 数据结构

```ts
type OutcomeWindow = 5 | 10 | 20 | 40 | 60;

interface OutcomeMetric {
  window: OutcomeWindow;

  futureReturn: number | null;
  maxFavorableExcursion: number | null;
  maxAdverseExcursion: number | null;

  maxHighDay: number | null;
  minLowDay: number | null;

  positiveDays: number | null;
  positiveDayRatio: number | null;

  gain3Reached: boolean | null;
  gain3Days: number | null;

  gain5Reached: boolean | null;
  gain5Days: number | null;

  gain10Reached: boolean | null;
  gain10Days: number | null;

  withinDrawdown3Pct: boolean | null;
  withinDrawdown5Pct: boolean | null;
  withinDrawdown10Pct: boolean | null;

  label: OutcomeLabel;
}

interface PatternOutcome {
  id: string;

  patternEventId: string;
  code: string;
  patternId: string;

  triggerDate: string;
  basePrice: number;

  overlap: OutcomeOverlap;

  metrics: OutcomeMetric[];

  createdAt: string;
  updatedAt: string;
}
```

要求：

- 每个形态事件可以有多个观察窗口。
- 每个窗口独立计算。
- 不完整窗口使用 insufficient。
- 不允许把缺失值写成0。
- 保留触发日期和基准价格。
- 结果必须能够追溯到原始 PatternEvent。

## 10. 数据库设计

创建 `PatternOutcome` 表。

字段：

| 字段           | 类型     | 说明               |
| -------------- | -------- | ------------------ |
| id             | String   | 主键               |
| patternEventId | String   | 关联 PatternEvent  |
| code           | String   | ETF 代码           |
| patternId      | String   | 形态类型           |
| triggerDate    | DateTime | 形态触发日期       |
| basePrice      | Float    | 触发日收盘价       |
| overlap        | Json     | 重叠事件信息       |
| metrics        | Json     | 五种窗口的表现指标 |
| createdAt      | DateTime | 创建时间           |
| updatedAt      | DateTime | 更新时间           |

唯一约束：

`patternEventId`

一个形态事件只对应一条 PatternOutcome 记录。

每次重新执行 Outcome 计算时，根据最新可用行情更新对应记录。

不单独建立每个窗口的数据库表。

## 11. 核心接口

### 11.1 Outcome 计算

```ts
interface OutcomeService {
  calculate(params: {
    patternEvent: PatternEvent;
    dailyKlines: IndicatorInput[];
  }): PatternOutcome;
}
```

要求：

- 根据形态触发日期定位基准 K 线。
- 使用触发日收盘价作为基准价。
- 从 T+1 开始计算未来表现。
- 计算5D、10D、20D、40D、60D。
- 计算全部收益、回撤和持续上涨指标。
- 不修改 PatternEvent。

### 11.2 批量计算

```ts
interface OutcomeBatchService {
  calculateByEvents(params: {
    events: PatternEvent[];
    dailyKlinesByCode: Map<string, IndicatorInput[]>;
  }): Promise<PatternOutcome[]>;
}
```

要求：

- 支持批量计算历史形态事件。
- 每个事件独立计算。
- 已存在的 Outcome 根据最新可用行情更新。
- 不足完整观察窗口的事件保留 insufficient 状态。
- 计算失败时记录错误，不得生成伪造的收益数据。

### 11.3 查询

```ts
interface OutcomeRepository {
  findByEventId(patternEventId: string): Promise<PatternOutcome | null>;

  findByCode(code: string): Promise<PatternOutcome[]>;

  findByPattern(patternId: string): Promise<PatternOutcome[]>;
}
```

## 12. 目录结构

```text
src/outcomes/
├── config/
│   └── index.ts
├── services/
│   ├── outcome.service.ts
│   └── outcome-batch.service.ts
├── calculators/
│   ├── return.calculator.ts
│   ├── excursion.calculator.ts
│   ├── duration.calculator.ts
│   └── label.calculator.ts
├── repositories/
│   └── outcome.repository.ts
├── types/
│   └── index.ts
└── index.ts
```

## 13. 开发任务

### Task 1：基础类型和配置

- 创建 OutcomeWindow。
- 创建 OutcomeLabel。
- 创建 OutcomeMetric。
- 创建 PatternOutcome。
- 固定观察窗口和收益阈值。

### Task 2：未来收益计算

- 实现未来收盘收益率。
- 实现未来最高收益率。
- 实现未来最大不利变动。
- 实现最高价和最低价出现时间。

### Task 3：持续上涨指标

- 实现正收益交易日数量。
- 实现正收益交易日占比。
- 实现目标收益触达判断。
- 实现目标收益触达时间。
- 实现回撤约束。
- 实现持续上涨标签。

### Task 4：缺失数据处理

- 实现有效交易日窗口。
- 实现不足窗口判断。
- 实现右删失。
- 实现异常价格检查。
- 不对缺失数据插值。

### Task 5：重叠事件分析字段

- 获取同 ETF、同形态的前一个事件。
- 计算有效交易日间隔。
- 计算20D重叠标记。
- 计算60D重叠标记。
- 明确这些字段只描述相邻事件关系，不直接决定 Research Engine 的非重叠样本。

### Task 6：数据库和 Repository

- 创建 PatternOutcome 表。
- 实现事件唯一关联。
- 实现创建和更新。
- 实现按事件、ETF、形态查询。

### Task 7：批量计算

- 实现历史事件批量计算。
- 支持不同观察窗口独立完成。
- 支持根据最新行情更新未完成窗口。
- 保留计算失败记录。

### Task 8：自动化测试

- 测试收益率公式。
- 测试最大有利变动。
- 测试最大不利变动。
- 测试最高价和最低价出现时间。
- 测试持续上涨标签。
- 测试目标收益触达时间。
- 测试回撤阈值。
- 测试不足观察窗口。
- 测试缺失行情。
- 测试重叠事件间隔。
- 验证未来数据没有进入 Pattern Engine。

## 14. 验收标准

1. 每个形态事件都可以独立计算未来表现。
2. 观察窗口固定为5D、10D、20D、40D、60D。
3. 基准价格统一为触发日收盘价。
4. 未来观察从 T+1 开始。
5. 所有收益指标使用前复权价格。
6. 计算未来收盘收益率。
7. 计算未来最高收益率。
8. 计算未来最大不利变动。
9. 计算最高价和最低价出现时间。
10. 计算上涨交易日数量和占比。
11. 计算达到3%、5%、10%收益目标的情况及时间。
12. 计算最大回撤3%、5%、10%的约束情况。
13. 支持20D、40D、60D持续上涨标签。
14. 不足完整观察窗口时标记 insufficient。
15. 不对缺失价格插值。
16. 保留右删失事件。
17. 记录同 ETF、同形态事件的重叠关系。
18. 不删除重叠事件。
19. 一个 PatternEvent 只对应一条 PatternOutcome。
20. Outcome 结果可以追溯到原始形态事件。
21. Outcome 未来表现数据不得回流到 Pattern Engine。
22. 所有指标公式和标签规则通过自动化测试。
23. OutcomeOverlap 不直接用于 Research Engine 的非重叠样本筛选。

本模块完成后，系统可以将历史技术形态转化为标准化的未来表现样本，为 Research Engine 提供统计研究数据。
