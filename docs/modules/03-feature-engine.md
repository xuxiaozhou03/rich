# 03 — Feature Engine

## 1. 模块目标

Feature Engine 负责将 K 线和 Indicator Engine 输出的基础指标，转换成标准化的技术特征。

核心目标：

1. 描述 ETF 当前的趋势结构。
2. 描述价格与均线之间的关系。
3. 描述趋势的强度和变化速度。
4. 描述波动率及其变化。
5. 描述成交量变化。
6. 描述上涨、回调和回撤情况。
7. 为 Pattern Engine 和 Research Engine 提供统一的特征数据。

Feature Engine 不负责：

- 行情数据采集。
- 技术指标公式计算。
- 趋势方向判定。
- 技术形态识别。
- 未来收益计算。
- 研究结果统计。

**本模块只计算特征，不判断某个特征是否代表好的交易机会。**

## 2. 数据输入

Feature Engine 依赖：

- Data Engine：K 线。
- Indicator Engine：技术指标。

输入结构：

```ts
interface FeatureKline extends IndicatorInput {
  amount: number | null;
}

interface FeatureInput {
  code: string;
  period: "day" | "week" | "month";
  klines: FeatureKline[];
  indicators: IndicatorPoint[];
}
```

要求：

- K 线与指标数据按日期升序排列。
- K 线和指标日期必须一一对应。
- 不能使用未来 K 线。
- 不能使用未来指标值。
- 指标为 null 时，依赖该指标的特征也必须为 null。
- 所有计算只能使用当前日期及之前的数据。

## 3. 特征设计

第一版将特征分为六类：

1. 均线结构特征。
2. 趋势斜率特征。
3. 价格位置特征。
4. 波动率特征。
5. 成交量特征。
6. 回撤与涨跌特征。

所有特征均保留原始数值，不进行主观评分。

### 3.1 均线结构特征

用于描述不同周期均线之间的关系。

| 特征            | 计算定义                                  | 输出   |
| --------------- | ----------------------------------------- | ------ |
| ma5_ma20        | SMA5 / SMA20 - 1                          | 比率   |
| ma10_ma20       | SMA10 / SMA20 - 1                         | 比率   |
| ma20_ma60       | SMA20 / SMA60 - 1                         | 比率   |
| ma60_ma120      | SMA60 / SMA120 - 1                        | 比率   |
| ma20_ma60_ma120 | MA20、MA60、MA120 的相对排列              | 枚举   |
| ma_alignment    | MA5、MA10、MA20、MA60、MA120 是否依次递增 | 布尔值 |

`ma20_ma60_ma120` 枚举：

```ts
type MaStructure = "bullish" | "bearish" | "mixed" | "insufficient";
```

判断规则：

- bullish：MA20 > MA60 > MA120。
- bearish：MA20 < MA60 < MA120。
- mixed：均线数据完整，但不符合以上两种排列。
- insufficient：所需均线存在 null。

`ma_alignment`：

- true：MA5 > MA10 > MA20 > MA60 > MA120。
- false：数据完整但不满足排列。
- null：所需数据不完整。

### 3.2 趋势斜率特征

用于描述均线和价格的变化方向、速度。

计算窗口：

- 5 根 K 线。
- 10 根 K 线。
- 20 根 K 线。
- 60 根 K 线。

均线斜率统一采用：

```text
slope(N) = (MA(t) / MA(t-N) - 1) / N
```

输出：

| 特征         | 计算对象 |
| ------------ | -------- |
| ma20_slope5  | MA20     |
| ma20_slope10 | MA20     |
| ma20_slope20 | MA20     |
| ma60_slope10 | MA60     |
| ma60_slope20 | MA60     |
| ma60_slope60 | MA60     |

价格斜率：

```text
close_slope20 = (Close(t) / Close(t-20) - 1) / 20
close_slope60 = (Close(t) / Close(t-60) - 1) / 60
```

要求：

- 使用对应日期的指标值。
- 所需历史数据不足时返回 null。
- 不对斜率进行主观分级。
- 不进行未来数据计算。

### 3.3 价格位置特征

用于描述当前价格处于均线和近期价格区间的什么位置。

| 特征            | 计算定义                              |
| --------------- | ------------------------------------- |
| close_ma5       | Close / MA5 - 1                       |
| close_ma20      | Close / MA20 - 1                      |
| close_ma60      | Close / MA60 - 1                      |
| close_ma120     | Close / MA120 - 1                     |
| high20_position | 当前收盘价相对过去20根K线最高价的位置 |
| high60_position | 当前收盘价相对过去60根K线最高价的位置 |
| low20_position  | 当前收盘价相对过去20根K线最低价的位置 |
| low60_position  | 当前收盘价相对过去60根K线最低价的位置 |

计算公式：

```text
high20_position = Close(t) / MAX(High(t-19 ... t)) - 1

high60_position = Close(t) / MAX(High(t-59 ... t)) - 1

low20_position = Close(t) / MIN(Low(t-19 ... t)) - 1

low60_position = Close(t) / MIN(Low(t-59 ... t)) - 1
```

窗口包含当前 K 线。

这些特征用于描述价格距离近期高点和低点的程度，不直接判断突破。

### 3.4 波动率特征

用于描述 ETF 的波动水平及波动变化。

| 特征                | 计算定义                                   |
| ------------------- | ------------------------------------------ |
| atr14_ratio         | ATR14 / Close                              |
| boll_width          | BOLL Width                                 |
| boll_width_change20 | 当前 BOLL Width / 20根K线前 BOLL Width - 1 |
| volatility20        | 过去20根K线的日收益率标准差                |
| volatility60        | 过去60根K线的日收益率标准差                |
| volatility_ratio    | volatility20 / volatility60                |

收益率：

```text
return(t) = Close(t) / Close(t-1) - 1
```

波动率：

```text
volatility(N) = STDDEV(return(t-N+1 ... t))
```

使用总体标准差，分母为 N。

要求：

- 波动率计算只使用历史收盘价。
- volatility20 和 volatility60 必须有足够的有效收益率数据。
- volatility60 为 0 时，volatility_ratio 返回 null。
- BOLL Width 为 0 时，相关比率返回 null。

### 3.5 成交量特征

用于描述成交量变化及量价关系。

成交量使用 Data Engine 提供的 K 线 volume，单位为份。

| 特征           | 计算定义                          |
| -------------- | --------------------------------- |
| volume_ma5     | 最近5根K线平均成交量              |
| volume_ma20    | 最近20根K线平均成交量             |
| volume_ratio5  | 当前成交量 / volume_ma5           |
| volume_ratio20 | 当前成交量 / volume_ma20          |
| volume_change  | 当前成交量 / 前一根K线成交量 - 1  |
| amount_ma20    | 最近20根K线平均成交额（有数据时） |

成交额使用 Data Engine 提供的 amount。

要求：

- 不通过成交量估算成交额。
- amount 缺失时，amount_ma20 返回 null。
- 成交量均值为 0 时，相应比率返回 null。
- 当前成交量为 0 时，volume_ratio 可以为 0。
- 不在 Feature Engine 中计算 OBV、VWAP 等额外技术指标。

### 3.6 回撤与涨跌特征

用于描述当前 ETF 的上涨幅度、近期回撤和价格变化。

| 特征         | 计算定义                                  |
| ------------ | ----------------------------------------- |
| return5      | Close(t) / Close(t-5) - 1                 |
| return10     | Close(t) / Close(t-10) - 1                |
| return20     | Close(t) / Close(t-20) - 1                |
| return60     | Close(t) / Close(t-60) - 1                |
| drawdown20   | 当前收盘价相对过去20根K线最高收盘价的回撤 |
| drawdown60   | 当前收盘价相对过去60根K线最高收盘价的回撤 |
| max_return20 | 过去20根K线最高价相对窗口首日收盘价的涨幅 |
| max_return60 | 过去60根K线最高价相对窗口首日收盘价的涨幅 |

计算公式：

```text
drawdown20 =
  Close(t) / MAX(Close(t-19 ... t)) - 1

drawdown60 =
  Close(t) / MAX(Close(t-59 ... t)) - 1

max_return20 =
  MAX(High(t-19 ... t)) / Close(t-20) - 1

max_return60 =
  MAX(High(t-59 ... t)) / Close(t-60) - 1
```

说明：

- drawdown 使用历史最高收盘价计算。
- max_return 使用历史最高价计算。
- 窗口包含当前 K 线。
- max_return 仅描述窗口内的最高涨幅，不代表实际可获得收益。

## 4. 多周期特征

Feature Engine 支持：

- 日 K 特征。
- 周 K 特征。
- 月 K 特征。

三个周期分别独立计算。

例如：

```ts
featureService.calculate({
  code: "510300.SH",
  period: "day",
  klines: dailyKlines,
  indicators: dailyIndicators,
});
```

周 K 和月 K 同理。

要求：

1. 不把日 K 特征简单换算成周 K 或月 K 特征。
2. 周 K 特征使用周 K 指标和周 K 行情。
3. 月 K 特征使用月 K 指标和月 K 行情。
4. 当前未完成的周 K、月 K 也必须支持计算和展示，不要求提供完成状态。
5. Feature Engine 不增加 `isComplete` 字段，也不自行推断交易日历。
6. 稳定趋势判断是否使用当前未完成周期由 Pattern Engine 的规则决定。

## 5. 输出数据结构

```ts
type FeatureValue = number | boolean | string | null;

interface FeaturePoint {
  code: string;
  period: "day" | "week" | "month";
  date: string;

  values: {
    // 均线结构
    ma5_ma20: number | null;
    ma10_ma20: number | null;
    ma20_ma60: number | null;
    ma60_ma120: number | null;
    ma20_ma60_ma120: MaStructure;
    ma_alignment: boolean | null;

    // 趋势斜率
    ma20_slope5: number | null;
    ma20_slope10: number | null;
    ma20_slope20: number | null;
    ma60_slope10: number | null;
    ma60_slope20: number | null;
    ma60_slope60: number | null;
    close_slope20: number | null;
    close_slope60: number | null;

    // 价格位置
    close_ma5: number | null;
    close_ma20: number | null;
    close_ma60: number | null;
    close_ma120: number | null;
    high20_position: number | null;
    high60_position: number | null;
    low20_position: number | null;
    low60_position: number | null;

    // 波动率
    atr14_ratio: number | null;
    boll_width: number | null;
    boll_width_change20: number | null;
    volatility20: number | null;
    volatility60: number | null;
    volatility_ratio: number | null;

    // 成交量
    volume_ma5: number | null;
    volume_ma20: number | null;
    volume_ratio5: number | null;
    volume_ratio20: number | null;
    volume_change: number | null;
    amount_ma20: number | null;

    // 回撤与涨跌
    return5: number | null;
    return10: number | null;
    return20: number | null;
    return60: number | null;
    drawdown20: number | null;
    drawdown60: number | null;
    max_return20: number | null;
    max_return60: number | null;
  };
}
```

每条 FeaturePoint 对应一根 K 线。

输出数量必须与输入 K 线数量一致。

## 6. 计算规则

### 6.1 历史数据边界

所有特征只允许使用当前日期及之前的数据。

例如：

计算 2025-01-10 的特征时：

- 可以使用 2025-01-10 及之前的 K 线。
- 不可以使用 2025-01-11 及之后的 K 线。
- 不可以使用未来的指标数据。

### 6.2 数据不足

所需数据不足时统一返回 null。

例如：

- MA120 尚未稳定：依赖 MA120 的特征返回 null。
- 过去60根 K 线不足：依赖60窗口的特征返回 null。
- 成交额缺失：amount_ma20 返回 null。

不允许：

- 使用 0 填充。
- 使用前一个有效值填充。
- 使用未来值填充。
- 删除整条 FeaturePoint。

### 6.3 数值处理

- 所有数值必须为有限数值。
- 比率统一使用小数形式，不转换成百分数。
- 例如 5% 输出为 0.05。
- 不对原始特征进行四舍五入。
- 展示层负责百分比格式化。
- 除数为 0 时返回 null。

### 6.4 计算确定性

相同输入必须产生相同输出。

Feature Engine 不允许依赖：

- 当前系统时间。
- 随机数。
- 外部行情接口。
- 用户配置之外的隐式参数。
- 未来数据。

## 7. 核心接口

### 7.1 FeatureService

```ts
interface CalculateFeatureParams {
  code: string;
  period: "day" | "week" | "month";
  klines: FeatureKline[];
  indicators: IndicatorPoint[];
}

interface FeatureService {
  calculate(params: CalculateFeatureParams): FeaturePoint[];
}
```

### 7.2 调用示例

```ts
const features = featureService.calculate({
  code: "510300.SH",
  period: "day",
  klines,
  indicators,
});
```

### 7.3 使用约束

- 不访问数据库。
- 不请求外部接口。
- 不直接依赖 Prisma。
- 不直接依赖 `trading-signals`。
- 不修改输入数组。
- 不进行趋势或形态判断。

## 8. 数据持久化

第一版不创建独立 Feature 数据表。

Feature Engine 作为纯计算模块运行。

理由：

1. 特征由 K 线和指标计算得到。
2. 第一版数据规模较小。
3. 不需要维护复杂的特征历史版本。
4. 可以在研究时重新计算。

第一版由上层调用 FeatureService，按需获得特征数据。

如果后续全量历史研究出现明显性能问题，再单独设计特征缓存和持久化，不在当前版本提前引入。

## 9. 目录结构

```text
src/features/
├── config/
│   └── index.ts
├── services/
│   └── feature.service.ts
├── calculators/
│   ├── moving-average.feature.ts
│   ├── slope.feature.ts
│   ├── price-position.feature.ts
│   ├── volatility.feature.ts
│   ├── volume.feature.ts
│   └── drawdown.feature.ts
├── types/
│   └── index.ts
└── index.ts
```

每个 calculator 只负责一类特征计算。

FeatureService 负责统一调度、输入校验、日期对齐和结果组合。

## 10. 开发任务

### Task 1：基础结构

- 创建 features 模块。
- 创建 FeaturePoint 类型。
- 创建输入输出类型。
- 创建统一 FeatureService。

### Task 2：均线结构特征

实现：

- 均线比率。
- 均线排列。
- 多均线结构。

### Task 3：趋势斜率特征

实现：

- MA20 斜率。
- MA60 斜率。
- Close 斜率。

### Task 4：价格位置特征

实现：

- 价格与均线偏离。
- 近期高点位置。
- 近期低点位置。

### Task 5：波动率特征

实现：

- ATR 比率。
- BOLL Width。
- BOLL Width 变化。
- 20、60窗口收益率波动率。

### Task 6：成交量特征

实现：

- 成交量均值。
- 成交量比率。
- 成交量变化。
- 成交额均值。

### Task 7：回撤与涨跌特征

实现：

- 多周期收益率。
- 20、60窗口回撤。
- 20、60窗口最高涨幅。

### Task 8：测试

- 验证所有公式。
- 验证窗口边界。
- 验证预热期。
- 验证数据不足。
- 验证除数为零。
- 验证历史数据无未来引用。
- 验证日、周、月独立计算。
- 验证输出与输入日期对齐。

## 11. 验收标准

1. 完成六类技术特征。
2. 所有特征都有明确计算公式。
3. 所有计算只使用当前及历史数据。
4. 所有指标依赖统一来自 Indicator Engine。
5. 不自行实现技术指标。
6. 不引入新的第三方技术指标库。
7. 数据不足统一返回 null。
8. 所有有效数值均为有限数值。
9. 支持日 K、周 K、月 K 独立计算。
10. FeatureService 为纯计算服务。
11. 不创建独立特征数据库表。
12. 所有特征公式通过自动化测试。

本模块完成后，为 Pattern Engine 提供标准化技术特征，用于识别趋势方向、趋势阶段和技术形态。
