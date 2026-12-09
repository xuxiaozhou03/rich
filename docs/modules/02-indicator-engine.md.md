# 02 — Indicator Engine

## 1. 模块目标

Indicator Engine 负责根据 ETF 日 K、周 K、月 K 计算基础技术指标。

核心原则：

**所有技术指标统一使用 `trading-signals`，不自行实现任何技术指标算法。**

模块只负责：

1. 接收标准化 K 线数据。
2. 调用 `trading-signals` 计算指标。
3. 统一指标参数。
4. 将计算结果与 K 线日期对齐。
5. 处理指标预热期和空值。
6. 输出统一的指标数据结构。

不负责：

- 行情数据采集。
- K 线聚合。
- 技术特征计算。
- 趋势判断。
- 技术形态识别。
- 未来收益计算。

## 2. 技术依赖

使用：

`trading-signals`

安装：

```bash
npm install trading-signals@8.4.1
```

要求：

- 固定依赖版本为 8.4.1。
- 使用 TypeScript 类型定义。
- 只使用该库提供的指标。
- 不允许自行实现指标公式。
- 不允许引入其他技术指标计算库。
- 不允许因为某个指标调用不方便而自行编写替代实现。

如果某个指标暂时无法通过当前版本的公开 API 使用，则标记为不支持，不得自行实现。

## 3. 指标范围

第一版固定支持以下指标。

### 3.1 趋势指标

| 指标 | 参数               | 输出                   |
| ---- | ------------------ | ---------------------- |
| SMA  | 5、10、20、60、120 | 不同周期简单移动平均线 |
| EMA  | 12、20、26、60     | 不同周期指数移动平均线 |
| MACD | 12、26、9          | DIF、DEA、Histogram    |
| ADX  | 14                 | ADX 趋势强度           |
| DMI  | 14                 | +DI、-DI、DX           |

### 3.2 动量指标

| 指标 | 参数   | 输出         |
| ---- | ------ | ------------ |
| RSI  | 14     | RSI14        |
| ROC  | 20、60 | ROC20、ROC60 |

### 3.3 波动率指标

| 指标 | 参数  | 输出                            |
| ---- | ----- | ------------------------------- |
| BOLL | 20、2 | Middle、Upper、Lower、%B、Width |
| ATR  | 14    | ATR14                           |

### 3.4 指标配置

统一采用以下默认配置：

```ts
export const IndicatorConfig = {
  sma: [5, 10, 20, 60, 120],
  ema: [12, 20, 26, 60],
  macd: {
    fastPeriod: 12,
    slowPeriod: 26,
    signalPeriod: 9,
  },
  rsi: {
    period: 14,
  },
  roc: [20, 60],
  boll: {
    period: 20,
    stdDev: 2,
  },
  atr: {
    period: 14,
  },
  adx: {
    period: 14,
  },
  dmi: {
    period: 14,
  },
} as const;
```

第一版不提供前端修改指标参数的功能。

指标参数集中维护，后续 Research Engine 可以在研究任务中指定不同参数组合。

## 4. 输入数据

Indicator Engine 接收标准化 K 线数组。

```ts
interface IndicatorInput {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}
```

输入要求：

- 日期升序排列。
- 每根 K 线必须属于同一 ETF。
- 同一日期不能重复。
- OHLC 必须是有效数值。
- 不允许 NaN 和 Infinity。
- 当前未完成周 K、月 K 可以计算指标并用于展示，不要求提供完成状态。

支持三个周期：

```ts
type KlinePeriod = "day" | "week" | "month";
```

周 K、月 K 由上游提供，Indicator Engine 不负责聚合。

## 5. 计算规则

### 5.1 计算方式

所有指标使用 `trading-signals` 提供的指标类或公开批量计算接口。

统一采用按时间顺序输入 K 线的方式：

1. 根据指标类型和参数创建指标实例。
2. 按日期升序逐根输入 K 线。
3. 每输入一根 K 线，读取当前指标结果。
4. 指标尚未稳定时输出 null。
5. 指标稳定后记录当前结果。
6. 将结果与当前 K 线日期对应。

使用库提供的 `isStable` 和结果读取接口处理预热期。

禁止自行计算指标预热长度来替代库的稳定状态。

禁止通过前值填充、0 填充等方式处理预热期。

### 5.2 指标输入映射

| 指标 | 输入数据         |
| ---- | ---------------- |
| SMA  | close            |
| EMA  | close            |
| MACD | close            |
| RSI  | close            |
| ROC  | close            |
| BOLL | close            |
| ATR  | high、low、close |
| ADX  | high、low、close |
| DMI  | high、low、close |

所有价格指标使用前复权价格。

成交量暂不参与本模块的指标计算。

### 5.3 MACD 输出

MACD 参数固定为：

- Fast Period：12
- Slow Period：26
- Signal Period：9

统一输出：

- macdDIF
- macdDEA
- macdHistogram

直接映射 `trading-signals` 的 MACD 结果，不自行计算 DIF、DEA 或 Histogram。

### 5.4 BOLL 输出

参数固定：

- Period：20
- Standard Deviation：2

统一输出：

- bollMiddle
- bollUpper
- bollLower
- bollPercentB
- bollWidth

其中 `%B` 和 `Width` 使用 `trading-signals` 提供的 Bollinger Bands %B 和 Bollinger Bands Width 指标。

不得自行计算替代。

### 5.5 DMI / ADX 输出

参数固定为 14。

统一输出：

- plusDI
- minusDI
- dx
- adx14

DMI 和 ADX 分别调用库提供的对应指标。

如果库的输出结构包含多个结果，通过 Adapter 统一映射。

## 6. 输出数据结构

所有指标统一按日期输出。

```ts
interface IndicatorPoint {
  date: string;

  values: {
    sma5: number | null;
    sma10: number | null;
    sma20: number | null;
    sma60: number | null;
    sma120: number | null;

    ema12: number | null;
    ema20: number | null;
    ema26: number | null;
    ema60: number | null;

    macdDIF: number | null;
    macdDEA: number | null;
    macdHistogram: number | null;

    rsi14: number | null;
    roc20: number | null;
    roc60: number | null;

    bollMiddle: number | null;
    bollUpper: number | null;
    bollLower: number | null;
    bollPercentB: number | null;
    bollWidth: number | null;

    atr14: number | null;

    plusDI: number | null;
    minusDI: number | null;
    dx: number | null;
    adx14: number | null;
  };
}
```

要求：

- 输出数量与输入 K 线数量一致。
- 每个输出日期与对应 K 线日期一致。
- 尚未稳定的指标结果为 null。
- 所有有效结果必须为有限数值。
- 不允许 NaN、Infinity。
- 不允许因为某项指标尚未稳定而删除整条日期记录。

## 7. 核心接口

### 7.1 指标计算服务

```ts
interface CalculateIndicatorParams {
  klines: IndicatorInput[];
  period: KlinePeriod;
}

interface IndicatorService {
  calculate(params: CalculateIndicatorParams): IndicatorPoint[];
}
```

调用示例：

```ts
const indicators = indicatorService.calculate({
  klines,
  period: "day",
});
```

### 7.2 计算要求

- 输入按日期升序。
- 使用默认 IndicatorConfig。
- 返回与输入等长的 IndicatorPoint 数组。
- 不访问数据库。
- 不直接请求行情接口。
- 不修改输入数据。
- 不持久化指标结果。

### 7.3 多周期计算

分别计算：

```ts
indicatorService.calculate({
  klines: dailyKlines,
  period: "day",
});

indicatorService.calculate({
  klines: weeklyKlines,
  period: "week",
});

indicatorService.calculate({
  klines: monthlyKlines,
  period: "month",
});
```

禁止将日 K 指标换算成周 K 或月 K 指标。

每个周期必须独立使用对应 K 线数据计算。

## 8. 第三方库封装

目录：

```text
src/indicators/
├── adapters/
│   └── trading-signals.adapter.ts
├── config/
│   └── index.ts
├── services/
│   └── indicator.service.ts
├── types/
│   └── index.ts
└── index.ts
```

### Adapter 职责

`trading-signals.adapter.ts`：

- 统一创建第三方指标实例。
- 统一输入 K 线数据。
- 统一判断指标是否稳定。
- 统一读取计算结果。
- 将库的输出转换成系统标准字段。

业务模块只能调用 IndicatorService，不直接导入 `trading-signals`。

### 库 API 使用要求

实现时以 `trading-signals@8.4.1` 的实际 TypeScript 类型定义为准。

需要明确每个指标对应的：

- 导出类名。
- 构造参数。
- 输入数据类型。
- 输入方法。
- 稳定状态读取方式。
- 结果读取方式。
- 结果字段映射。

不得猜测 API 名称或结果字段。

## 9. 数据持久化

第一版不创建独立指标数据库表。

原因：

- 指标可以根据日 K 重新计算。
- 指标是基础行情的派生数据。
- 暂时没有独立管理指标历史版本的需求。

第一版计算结果由 IndicatorService 返回，供 Feature Engine 和 Monitor 使用。

## 10. 开发任务

### Task 1：依赖和基础结构

- 安装固定版本 `trading-signals@8.4.1`。
- 创建 indicators 模块。
- 创建 IndicatorConfig。
- 创建输入输出类型。

### Task 2：核对库 API

逐项确认第一版指标的实际导出和类型定义：

- SMA
- EMA
- MACD
- RSI
- ROC
- Bollinger Bands
- Bollinger Bands %B
- Bollinger Bands Width
- ATR
- DMI
- ADX

建立指标与系统输出字段的映射。

### Task 3：Adapter

- 实现指标实例创建。
- 实现 K 线顺序输入。
- 实现稳定状态判断。
- 实现结果读取。
- 实现标准字段映射。

### Task 4：IndicatorService

- 实现统一计算入口。
- 支持日 K。
- 支持周 K。
- 支持月 K。
- 实现日期对齐。
- 实现预热期 null 输出。
- 实现异常数据检查。

### Task 5：测试

- 验证每个指标可以正常计算。
- 验证每个指标参数正确。
- 验证预热期输出 null。
- 验证输出数量和日期对齐。
- 验证日、周、月独立计算。
- 验证异常输入处理。
- 验证结果不包含 NaN 和 Infinity。

## 11. 验收标准

1. 使用 `trading-signals@8.4.1`。
2. 不自行实现任何技术指标算法。
3. 不引入其他技术指标库。
4. 支持第一版定义的全部指标和参数。
5. 指标结果与输入 K 线日期一一对应。
6. 预热期统一输出 null。
7. 支持日 K、周 K、月 K 独立计算。
8. 不使用未来 K 线参与历史指标计算。
9. 业务模块不直接依赖 `trading-signals`。
10. 不创建独立指标数据库表。
11. 指标计算通过自动化测试。

本模块完成后，为 Feature Engine 提供统一的基础技术指标数据。
