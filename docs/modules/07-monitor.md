# 07 — Monitor

## 1. 模块目标

Monitor 是 ETF Trend Monitor 的前端展示和交互模块。

它不负责行情采集、指标计算、特征计算、趋势识别或未来表现评估，而是整合前面模块的结果，为用户提供统一的 ETF 趋势监控工作台。

核心功能：

1. 查看研究池内 ETF 的当前趋势状态。
2. 按趋势方向、趋势阶段和技术形态筛选 ETF。
3. 查看 ETF 日 K、周 K、月 K 走势。
4. 查看技术指标、技术特征和趋势识别结果。
5. 查看当前及历史形态事件。
6. 查看历史形态研究统计结果。
7. 对比不同形态的历史表现。

核心使用场景：

- 当前有哪些 ETF 正处于上涨趋势？
- 哪些 ETF 正在形成突破或回调恢复形态？
- 哪些 ETF 的日、周、月周期趋势方向一致？
- 某种形态过去出现后，未来表现如何？
- 当前出现的形态，在历史研究中表现怎么样？

本模块不提供实盘交易、策略下单和自动交易功能。

## 2. 设计原则

### 2.1 Monitor 不负责计算

Monitor 只负责读取和展示已有数据。

各模块职责：

| 模块             | Monitor 使用的数据                                   |
| ---------------- | ---------------------------------------------------- |
| Data Engine      | ETF 基础信息、日 K                                   |
| Indicator Engine | MA、EMA、MACD、RSI、BOLL、ATR、ADX 等指标            |
| Feature Engine   | 均线结构、斜率、价格位置、波动率、成交量、回撤等特征 |
| Pattern Engine   | 趋势方向、趋势阶段、形态事件                         |
| Outcome Engine   | 历史形态未来表现                                     |
| Research Engine  | 历史形态统计、研究结果、参数实验结果                 |

Monitor 不得重复实现上述模块的计算逻辑。

### 2.2 当前监控与历史研究隔离

当前监控和历史研究使用不同的数据口径。

**当前监控：**

- 使用截至最新可用日 K 的数据。
- 使用当日或之前最近一条 TrendState。
- 使用截至当前观察日期识别出的 PatternEvent。
- 不使用未来行情。
- 不使用 Outcome 的未来表现指标进行当前机会排序。

**历史研究：**

- 使用 PatternEvent 和 PatternOutcome。
- 展示历史形态的未来收益、回撤、持续上涨比例等统计结果。
- 允许按形态、周期、趋势环境和 ETF 分类查看统计。

### 2.3 多周期统一展示

支持三个周期：

- 日 K：局部形态和短期变化。
- 周 K：中期趋势判断。
- 月 K：长期趋势背景。

周 K、月 K 由日 K 聚合生成，不独立存储。

当前未完成周 K、月 K 也参与趋势方向、趋势阶段、多周期共振和形态识别。

图表展示与 Pattern Engine 使用相同的周期聚合规则。

历史日期查看时，必须使用截至该历史日期的日 K 重新聚合周 K、月 K，不能使用当前完整周期数据回填历史。

### 2.4 数据状态可解释

所有趋势方向、趋势阶段和形态事件都需要能够查看识别依据。

不能只展示一个 bullish 或 breakout 标签，而不提供对应的指标、特征和触发条件。

## 3. 页面结构

第一版包含四个页面：

```text
ETF Trend Monitor
├── 01 趋势监控
├── 02 ETF 详情
├── 03 历史形态研究
└── 04 研究实验
```

页面说明：

| 页面         | 主要用途                                  |
| ------------ | ----------------------------------------- |
| 趋势监控     | 查看 ETF 当前趋势和形态机会               |
| ETF 详情     | 查看单只 ETF 的行情、指标、特征和历史形态 |
| 历史形态研究 | 查看历史形态统计表现                      |
| 研究实验     | 查看参数实验配置和实验结果                |

## 4. 页面一：趋势监控

### 4.1 页面目标

展示当前研究池内所有 ETF 的趋势状态和形态事件。

用户进入页面后，可以快速发现：

- 当前处于上涨趋势的 ETF。
- 当前处于下跌趋势的 ETF。
- 正在形成技术突破的 ETF。
- 正在回调或恢复的 ETF。
- 多周期方向一致的 ETF。

### 4.2 顶部统计

展示以下统计：

| 统计项       | 说明                          |
| ------------ | ----------------------------- |
| ETF 总数     | 当前研究池 ETF 数量           |
| 上涨趋势     | bullish + strong_bullish      |
| 震荡趋势     | sideways                      |
| 下跌趋势     | bearish + strong_bearish      |
| 形态活跃数量 | 当前 active PatternEvent 数量 |

统计均基于当前最新 TrendState 和 PatternEvent。

`insufficient` 不计入上涨、震荡和下跌数量，但可以单独展示数据不足数量。

### 4.3 ETF 列表

采用表格形式展示 ETF。

字段：

| 字段       | 说明                 |
| ---------- | -------------------- |
| 排名       | 当前筛选结果中的序号 |
| ETF 代码   | ETF 唯一代码         |
| ETF 名称   | ETF 名称             |
| 分类       | ETF 分类             |
| 规模       | ETF 最新规模         |
| 最新收盘价 | 最新日 K 收盘价      |
| 最新日期   | 最新日 K 日期        |
| 日趋势     | 日 K 趋势方向        |
| 周趋势     | 周 K 趋势方向        |
| 月趋势     | 月 K 趋势方向        |
| 趋势阶段   | 当前主要趋势阶段     |
| 活跃形态   | 当前 active 形态     |
| 多周期共振 | 多周期方向是否一致   |

点击 ETF 行进入 ETF 详情页。

### 4.4 默认排序

默认按以下优先级排序：

1. strong_bullish
2. bullish
3. sideways
4. bearish
5. strong_bearish
6. insufficient

同一趋势方向内，优先展示有 active 形态事件的 ETF。

再按照 ETF 代码升序，保证排序稳定。

不使用历史 Outcome 表现进行默认排序。

### 4.5 筛选器

支持以下筛选条件：

| 筛选项         | 可选值                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| ETF 分类       | 全部及已有 ETF 分类                                                                                    |
| 趋势方向       | 全部、strong_bullish、bullish、sideways、bearish、strong_bearish、insufficient                         |
| 趋势阶段       | 全部、starting、accelerating、pullback、recovering、weakening、ending、ongoing、sideways、insufficient |
| 活跃形态       | 全部及六种形态                                                                                         |
| 多周期方向     | 全部、三周期看涨、三周期看跌、方向不一致                                                               |
| 是否有活跃形态 | 全部、有、无                                                                                           |

筛选条件之间使用 AND 关系。

支持清空筛选条件。

### 4.6 多周期共振

第一版定义：

**三周期看涨：**

日、周、月三个周期均为 bullish 或 strong_bullish。

**三周期看跌：**

日、周、月三个周期均为 bearish 或 strong_bearish。

**方向不一致：**

不满足以上两个条件的其他组合。

如果任一周期为 insufficient，则多周期共振状态为 insufficient。

不额外创建新的 PatternEvent。

多周期共振的正式形态识别仍由 Pattern Engine 的 `MULTI_PERIOD_BULLISH_ALIGNMENT` 负责。

Monitor 只展示识别结果。

## 5. 页面二：ETF 详情

### 5.1 页面目标

提供单只 ETF 的完整技术分析视图。

页面由以下区域组成：

```text
ETF 基础信息
  -> 趋势状态
  -> 多周期 K 线
  -> 技术指标
  -> 技术特征
  -> 形态事件
  -> 历史研究表现
```

### 5.2 ETF 基础信息

展示：

- ETF 名称。
- ETF 代码。
- ETF 分类。
- 跟踪指数名称。
- 跟踪指数代码。
- 基金规模。
- 最新收盘价。
- 最新交易日期。

### 5.3 当前趋势状态

分别展示日、周、月三个周期：

| 字段         | 说明                   |
| ------------ | ---------------------- |
| 趋势方向     | strong_bullish 等      |
| 趋势阶段     | starting 等            |
| 趋势状态日期 | 对应 TrendState 日期   |
| 趋势解释     | 当前趋势识别的主要依据 |

主要趋势方向采用 Pattern Engine 的周 K TrendState。

日 K 和月 K 作为短期形态与长期背景展示。

当周 K 趋势状态不可用时，显示 insufficient，不使用日 K 或月 K 结果代替周 K 趋势。

### 5.4 K 线图

使用 Lightweight Charts。

支持：

- 日 K。
- 周 K。
- 月 K。

默认展示日 K。

周期切换时，重新加载对应周期的 K 线和指标数据。

K 线图支持：

- 缩放。
- 拖动。
- 十字光标。
- 日期定位。
- 指标叠加。
- 多指标切换。

日 K、周 K、月 K 使用相同的前复权价格口径。

周 K、月 K 由日 K 聚合，包含当前未完成周期。

### 5.5 技术指标展示

第一版支持：

**主图指标：**

- SMA 5、10、20、60、120。
- EMA 12、20、26、60。
- BOLL Middle、Upper、Lower。

**副图指标：**

- MACD。
- RSI。
- ROC。
- ATR。
- ADX。
- DMI（+DI、-DI、DX）。

展示规则：

1. 主图指标叠加在 K 线图上。
2. 副图指标独立显示。
3. 支持指标显示和隐藏。
4. 支持切换指标参数（仅限已定义参数组合）。
5. 指标计算结果与 Indicator Engine 保持一致。
6. 不在前端自行计算指标。

### 5.6 技术特征展示

按 Feature Engine 的六类特征展示：

| 特征分类   | 展示内容                 |
| ---------- | ------------------------ |
| 均线结构   | 均线排列、价格与均线位置 |
| 趋势斜率   | MA20、MA60 等斜率        |
| 价格位置   | 价格相对区间的位置       |
| 波动率     | ATR、波动率、BOLL Width  |
| 成交量     | 成交量变化、量价关系     |
| 回撤与涨跌 | 近期收益、回撤、反弹幅度 |

特征以数值、状态标签和必要的简短解释展示。

不在前端重新计算特征。

### 5.7 形态事件

展示该 ETF 的全部历史形态事件。

字段：

| 字段     | 说明                      |
| -------- | ------------------------- |
| 形态名称 | Pattern ID                |
| 触发日期 | 形态首次满足条件的日期    |
| 状态     | active / expired          |
| 识别周期 | 日 K、周 K、月 K 或多周期 |
| 触发依据 | 对应形态的关键指标和特征  |
| 当前状态 | 是否仍然活跃              |

点击事件可以查看详细触发依据。

形态事件列表按触发日期倒序排列。

### 5.8 历史表现

如果该形态事件已经有完整 Outcome，则展示：

- 5D、10D、20D、40D、60D 收益。
- MFE。
- MAE。
- 持续上涨标签。
- 达到目标收益所需时间。

如果对应观察窗口不足，则展示 insufficient。

当前未完成形态事件可以展示形态状态，但不能展示不存在的未来表现。

历史表现只用于复盘，不参与当前趋势识别。

## 6. 页面三：历史形态研究

### 6.1 页面目标

展示 Research Engine 已经计算完成的历史研究结果。

主要用于回答：

- 哪种形态出现后更容易持续上涨？
- 哪种形态的未来收益更高？
- 哪种形态的最大回撤更小？
- 哪种形态在不同趋势环境下表现更好？
- 不同 ETF 分类中，形态效果是否存在差异？

Monitor 不重新计算统计结果，只查询 Research Engine。

### 6.2 研究结果列表

展示历史 ResearchRun。

字段：

| 字段     | 说明                                |
| -------- | ----------------------------------- |
| 研究名称 | 研究任务名称                        |
| 研究时间 | 创建或完成时间                      |
| 研究范围 | ETF、形态、时间区间                 |
| 观察窗口 | 5D、10D、20D、40D、60D              |
| 样本数量 | 实际参与统计的样本数量              |
| 状态     | pending、running、completed、failed |

点击进入研究结果详情。

### 6.3 研究结果详情

展示：

**基础信息：**

- 研究名称。
- 研究时间范围。
- ETF 范围。
- 形态范围。
- 观察窗口。
- 分组条件。
- 样本口径。

**统计结果：**

- 样本数量。
- 正收益率。
- 持续上涨率。
- 收益均值和中位数。
- 收益分位数。
- MFE、MAE。
- 目标收益触达率。
- Wilson 95% 区间。
- 目标收益未触达数量。
- MAE 10% 和 90% 分位数。
- 最高价出现时间均值和中位数。
- positive、negative、sideways 数量及比例。

每个统计分组展示完整结果。

### 6.4 统计图表

第一版提供：

1. 不同形态的持续上涨率对比。
2. 不同形态的未来收益中位数对比。
3. 不同形态的最大不利变动对比。
4. 不同观察窗口的收益变化。
5. 不同 ETF 分类下的形态表现。
6. 不同趋势方向下的形态表现。

使用图表展示统计结果。

图表数据直接来自 ResearchResult，不在前端重新计算统计值。

### 6.5 样本追溯

每个统计分组提供实际参与统计的事件列表。

数据来源：

`ResearchGroupResult.sampleEventIds`

点击事件 ID，可以跳转到对应 ETF 详情页的形态事件位置。

样本列表展示：

- ETF 代码。
- ETF 名称。
- 形态名称。
- 触发日期。
- 触发时趋势方向。
- 触发时趋势阶段。
- 对应观察窗口的收益和回撤。

如果样本因观察窗口不足而未参与某项统计，不应将其展示为该项统计的有效样本。

## 7. 页面四：研究实验

### 7.1 页面目标

展示 Research Engine 创建的参数实验及实验结果。

实验执行由 Research Engine 负责。

Monitor 只负责创建实验请求、展示执行状态和查看结果。

### 7.2 实验列表

展示：

- 实验名称。
- 实验形态。
- 参数组合数量。
- 历史数据范围。
- 创建时间。
- 执行状态。
- 完成时间。

状态：

- pending
- running
- completed
- failed

### 7.3 实验详情

展示：

- 实验基础信息。
- 实验参数配置。
- 参数组合。
- 每组参数的样本数量。
- 每组参数的持续上涨率。
- 每组参数的收益和回撤。
- 不同参数组合之间的表现对比。

参数实验结果与正式研究结果分开展示。

不得将实验产生的临时 PatternEvent、TrendState 或 PatternOutcome 覆盖正式数据。

### 7.4 实验操作

支持：

- 创建实验。
- 查看实验详情。
- 执行实验。
- 查看执行状态。
- 查看实验结果。

执行操作调用 Research Engine 的实验执行接口。

Monitor 不自行执行参数识别和统计计算。

## 8. 数据接口

所有接口由 Hono 提供。

统一前缀：

`/api`

### 8.1 趋势监控接口

#### 获取趋势监控列表

`GET /api/monitor/etfs`

查询参数：

```ts
interface MonitorEtfQuery {
  category?: string;
  direction?: string;
  phase?: string;
  patternId?: string;
  resonance?: "bullish" | "bearish" | "mixed" | "insufficient";
  hasActivePattern?: boolean;

  page?: number;
  pageSize?: number;
  sortBy?: "trend" | "pattern" | "scale" | "code";
  sortOrder?: "asc" | "desc";
}
```

返回：

```ts
interface MonitorEtfItem {
  code: string;
  name: string;
  category: string;
  scale: number;

  latestDate: string;
  latestClose: number;

  dailyTrend: TrendState | null;
  weeklyTrend: TrendState | null;
  monthlyTrend: TrendState | null;

  mainDirection: string;
  mainPhase: string;

  activePatterns: PatternEvent[];

  resonance: "bullish" | "bearish" | "mixed" | "insufficient";
}
```

分页返回：

```ts
interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
```

默认按趋势方向排序。

#### 获取监控统计

`GET /api/monitor/summary`

返回：

```ts
interface MonitorSummary {
  totalEtfs: number;

  strongBullish: number;
  bullish: number;
  sideways: number;
  bearish: number;
  strongBearish: number;
  insufficient: number;

  activePatternCount: number;
}
```

统计口径与趋势监控列表保持一致。

### 8.2 ETF 详情接口

#### 获取 ETF 基础信息

`GET /api/monitor/etfs/:code`

返回 ETF 基础信息及最新行情。

#### 获取 K 线

`GET /api/monitor/etfs/:code/klines`

参数：

```ts
interface KlineQuery {
  period: "day" | "week" | "month";
  startDate?: string;
  endDate?: string;
}
```

返回：

```ts
interface MonitorKline {
  date: string;

  open: number;
  high: number;
  low: number;
  close: number;

  volume: number;
}
```

规则：

- day 直接读取数据库日 K。
- week 通过日 K 聚合。
- month 通过日 K 聚合。
- 周 K、月 K 包含当前未完成周期。
- 按日期升序返回。
- 历史日期查询只能使用查询日期及之前的日 K。

#### 获取技术指标

`GET /api/monitor/etfs/:code/indicators`

参数：

```ts
interface IndicatorQuery {
  period: "day" | "week" | "month";
  startDate?: string;
  endDate?: string;
}
```

返回对应周期的指标计算结果。

指标由 Indicator Engine 计算，Monitor 不实现计算公式。

#### 获取技术特征

`GET /api/monitor/etfs/:code/features`

参数与指标接口相同。

返回 Feature Engine 的特征结果。

#### 获取趋势状态

`GET /api/monitor/etfs/:code/trends`

参数：

```ts
interface TrendQuery {
  period?: "day" | "week" | "month";
  startDate?: string;
  endDate?: string;
}
```

返回对应周期的 TrendState 历史记录。

#### 获取形态事件

`GET /api/monitor/etfs/:code/patterns`

参数：

```ts
interface PatternEventQuery {
  patternId?: string;
  status?: "active" | "expired";
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}
```

返回该 ETF 的历史形态事件。

#### 获取形态事件详情

`GET /api/monitor/patterns/:eventId`

返回：

- 形态事件基本信息。
- 触发日期。
- 识别周期。
- 触发时趋势方向。
- 触发时趋势阶段。
- 触发依据。
- 当前状态。
- 对应 Outcome（如果已经计算）。

### 8.3 历史研究接口

#### 获取研究列表

`GET /api/monitor/research/runs`

参数：

```ts
interface ResearchRunQuery {
  status?: string;
  page?: number;
  pageSize?: number;
}
```

#### 获取研究详情

`GET /api/monitor/research/runs/:id`

返回研究配置、执行状态和结果概览。

#### 获取研究分组结果

`GET /api/monitor/research/runs/:id/results`

参数：

```ts
interface ResearchResultQuery {
  window?: 5 | 10 | 20 | 40 | 60;
  patternId?: string;
  groupBy?: string;
  page?: number;
  pageSize?: number;
}
```

返回对应分组的完整统计结果。

#### 获取研究样本

`GET /api/monitor/research/results/:resultId/samples`

参数：

```ts
interface ResearchSampleQuery {
  page?: number;
  pageSize?: number;
}
```

根据 `sampleEventIds` 查询实际参与统计的形态事件。

### 8.4 研究实验接口

#### 获取实验列表

`GET /api/monitor/research/experiments`

#### 创建实验

`POST /api/monitor/research/experiments`

请求参数由 Research Engine 的实验创建契约定义。

#### 执行实验

`POST /api/monitor/research/experiments/:id/execute`

调用 ResearchExperimentService.execute。

#### 获取实验详情

`GET /api/monitor/research/experiments/:id`

#### 获取实验结果

`GET /api/monitor/research/experiments/:id/results`

所有实验接口均委托 Research Engine，不在 Monitor 实现实验逻辑。

## 9. 前端技术方案

### 9.1 技术栈

- HTML
- CSS
- JavaScript
- Vue 3 CDN
- Lightweight Charts

不使用：

- React。
- Next.js。
- Vite。
- Webpack。
- TypeScript 编译。
- 前端构建流程。

前端使用浏览器直接加载 Vue CDN 和 JavaScript 文件。

### 9.2 页面路由

第一版使用简单前端路由。

页面路径：

```text
/
  趋势监控

/etf/:code
  ETF 详情

/research
  历史形态研究

/research/:id
  研究详情

/experiments
  研究实验

/experiments/:id
  实验详情
```

可以使用 Vue Router CDN，也可以使用轻量级 History API。

第一版统一使用 History API，不额外引入 Vue Router。

### 9.3 前端目录

```text
src/web/
├── index.html
├── assets/
│   ├── css/
│   │   ├── base.css
│   │   ├── layout.css
│   │   ├── components.css
│   │   └── pages.css
│   └── js/
│       ├── app.js
│       ├── router.js
│       ├── api.js
│       ├── components/
│       │   ├── kline-chart.js
│       │   ├── trend-badge.js
│       │   ├── pattern-list.js
│       │   └── data-table.js
│       └── pages/
│           ├── monitor.js
│           ├── etf-detail.js
│           ├── research-list.js
│           ├── research-detail.js
│           ├── experiment-list.js
│           └── experiment-detail.js
└── vendor/
```

Vue 和 Lightweight Charts 优先使用 CDN，不要求将第三方库复制到项目目录。

### 9.4 图表

使用 Lightweight Charts 展示：

- K 线。
- 均线。
- BOLL。
- 成交量。
- MACD。
- RSI。
- ROC。
- ATR。
- ADX。
- DMI。

图表必须支持：

- 多周期切换。
- 时间范围调整。
- 指标显示和隐藏。
- 十字光标。
- 日期和价格信息提示。

指标数据从后端接口获取。

不要在浏览器中重新计算指标。

## 10. 数据更新和展示一致性

Monitor 不负责数据更新。

每次 Data Engine 全量采集成功后，系统应重新生成当前数据对应的：

1. 指标计算结果。
2. 技术特征。
3. 趋势状态。
4. 形态事件。

Outcome 和 Research 结果由各自模块负责计算。

Monitor 读取当前数据库中已经完成的计算结果。

如果全量采集失败，Data Engine 保留旧数据，Monitor 继续展示旧数据，不展示不完整的新数据。

前端展示最新数据日期，避免用户误认为数据实时更新。

第一版不实现自动刷新和消息推送。用户重新进入页面或手动刷新浏览器时重新获取数据。

## 11. 错误处理

统一 API 错误结构：

```ts
interface ApiError {
  code: string;
  message: string;
}
```

常见错误：

| 错误                  | 处理                         |
| --------------------- | ---------------------------- |
| ETF 不存在            | 返回 404                     |
| K 线为空              | 展示暂无行情数据             |
| 指标数据不足          | 展示数据不足，不显示伪造数值 |
| 趋势状态不存在        | 展示 insufficient            |
| Outcome 不存在        | 展示尚无完整未来表现         |
| ResearchRun 不存在    | 返回 404                     |
| ResearchResult 不存在 | 展示暂无研究结果             |
| 实验不存在            | 返回 404                     |
| 接口执行失败          | 展示错误信息                 |

所有前端页面需要具备：

- 加载状态。
- 空数据状态。
- 错误状态。
- 正常展示状态。

## 12. 开发任务

### Task 1：前端基础框架

- 创建 `src/web`。
- 创建 HTML 入口。
- 引入 Vue 3 CDN。
- 引入 Lightweight Charts。
- 实现基础布局。
- 实现 History API 路由。
- 实现统一 API 请求封装。

### Task 2：趋势监控页面

- 实现顶部统计。
- 实现 ETF 表格。
- 实现分类筛选。
- 实现趋势方向筛选。
- 实现趋势阶段筛选。
- 实现形态筛选。
- 实现多周期共振筛选。
- 实现默认排序。
- 实现分页。
- 实现 ETF 详情跳转。

### Task 3：ETF 详情页面

- 实现 ETF 基础信息。
- 实现趋势状态展示。
- 实现日 K、周 K、月 K 切换。
- 实现 K 线图。
- 实现主图指标。
- 实现副图指标。
- 实现技术特征展示。
- 实现形态事件列表。
- 实现形态事件详情。
- 实现历史 Outcome 展示。

### Task 4：历史研究页面

- 实现 ResearchRun 列表。
- 实现研究详情。
- 实现统计结果表格。
- 实现形态对比图表。
- 实现观察窗口切换。
- 实现分类和趋势环境分组查看。
- 实现样本事件列表。
- 实现样本跳转 ETF 详情。

### Task 5：研究实验页面

- 实现实验列表。
- 实现实验详情。
- 实现创建实验。
- 实现执行实验。
- 实现执行状态展示。
- 实现参数组合对比。
- 实现实验结果查看。

### Task 6：后端 API

- 实现趋势监控列表接口。
- 实现监控统计接口。
- 实现 ETF 基础信息接口。
- 实现 K 线接口。
- 实现指标接口。
- 实现特征接口。
- 实现趋势状态接口。
- 实现形态事件接口。
- 实现研究结果接口。
- 实现实验接口。

### Task 7：联调和验收

- 验证所有页面数据来源。
- 验证日、周、月 K 线聚合结果。
- 验证指标与 Indicator Engine 一致。
- 验证趋势和形态与 Pattern Engine 一致。
- 验证历史研究结果与 Research Engine 一致。
- 验证当前监控不使用未来 Outcome 数据。
- 验证样本事件可以追溯。
- 验证数据为空和接口异常时的展示。

## 13. 验收标准

### 趋势监控

1. 能够展示研究池内全部 ETF。
2. 能够展示 ETF 基础信息和最新行情。
3. 能够展示日、周、月三个周期的趋势方向。
4. 能够展示趋势阶段。
5. 能够展示当前活跃形态。
6. 能够按分类、趋势方向、趋势阶段和形态筛选。
7. 能够按多周期共振状态筛选。
8. 默认排序不依赖未来 Outcome。
9. 点击 ETF 能进入详情页。

### ETF 详情

10. 能够展示 ETF 基础信息。
11. 能够切换日 K、周 K、月 K。
12. 能够展示当前未完成的周 K、月 K。
13. 能够展示主图和副图技术指标。
14. 能够展示 Feature Engine 计算的技术特征。
15. 能够查看历史 TrendState。
16. 能够查看 active 和 expired 形态事件。
17. 能够查看形态触发依据。
18. 能够查看已经计算完成的历史 Outcome。
19. 数据不足时不展示伪造结果。

### 历史研究

20. 能够查看历史 ResearchRun。
21. 能够查看研究配置和执行状态。
22. 能够查看完整统计分组结果。
23. 能够展示不同形态的统计对比。
24. 能够查看不同观察窗口的表现。
25. 能够查看实际参与统计的样本事件。
26. 能够从样本事件跳转到 ETF 详情。

### 研究实验

27. 能够查看实验列表。
28. 能够创建参数实验。
29. 能够执行参数实验。
30. 能够查看实验执行状态。
31. 能够对比不同参数组合的历史表现。
32. 实验结果与正式数据隔离。

### 数据和架构

33. Monitor 不实现指标计算。
34. Monitor 不实现特征计算。
35. Monitor 不实现趋势和形态识别。
36. Monitor 不实现 Outcome 计算。
37. Monitor 不实现 Research 统计。
38. 当前趋势监控不使用未来数据。
39. 历史周 K、月 K 按历史观察日期聚合。
40. 前端不需要编译。
41. 前端使用 Vue CDN 和 Lightweight Charts。
42. 所有 API 有统一错误处理。
43. 全量数据采集失败时，Monitor 继续展示上一份完整数据。

## 14. 第一版明确不做

- 实盘交易。
- 自动下单。
- 交易账户管理。
- 自动买卖信号。
- 自动消息推送。
- 价格预警。
- 自定义指标编辑器。
- 自定义形态编辑器。
- 机器学习预测。
- 自动参数优化。
- 多 ETF 组合策略。
- 实时行情。
- 分时图。
- 资金流向分析。
- 盘口数据。

## 15. 模块完成定义

Monitor 完成后，ETF Trend Monitor 的第一版功能闭环成立：

```text
Data Engine
  -> Indicator Engine
  -> Feature Engine
  -> Pattern Engine
  -> Outcome Engine
  -> Research Engine
  -> Monitor
```

用户可以完成：

1. 运行爬虫脚本，全量采集 ETF 和历史日 K。
2. 查看研究池内 ETF 的当前趋势。
3. 发现正在形成的技术形态。
4. 查看单只 ETF 的多周期走势和识别依据。
5. 研究历史形态出现后的未来表现。
6. 比较不同形态、趋势环境和参数组合的历史统计结果。
7. 追溯统计样本，检查历史形态及其实际走势。

最终产品目标：

**通过历史行情研究技术形态与持续上涨趋势之间的关系，并利用已经验证的技术形态，对当前 ETF 进行持续监控和筛选。**
