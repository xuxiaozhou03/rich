# 01 — Data Engine

## 1. 模块目标

Data Engine 负责 ETF 基础信息和历史日 K 线数据的采集、处理、校验和存储。

核心功能：

1. 获取 ETF 列表。
2. ETF 分类和筛选。
3. 获取 ETF 完整历史前复权日 K。
4. 数据标准化和质量校验。
5. 校验通过后全量覆盖数据库。
6. 记录每次采集任务的执行结果。

不负责技术指标、技术特征、趋势识别和历史收益研究。

## 2. 数据来源

第一版使用红色火箭行情接口。

基础地址：

`https://hongsehuojian.com/fundex-quote`

### 2.1 ETF 列表

接口：

`GET /allPage/findListByEtf`

请求参数：

- `classA=`
- `classB=`
- `orderBy=l.scale`
- `order=desc`
- `searchValue=`
- `isSelected=`
- `pageNo=1`
- `pageSize=2000`
- `position=`

主要字段：

| 来源字段      | 系统字段    |
| ------------- | ----------- |
| securityCode  | code        |
| securityName  | name        |
| scale         | scale       |
| trackIndex    | indexCode   |
| trackingIndex | indexName   |
| premiumRate   | premiumRate |

接口返回为空或结构异常时，本次任务失败，不允许覆盖已有数据。

### 2.2 日 K 线

接口：

`GET /line/kline`

请求参数：

| 参数         | 值         |
| ------------ | ---------- |
| securityCode | ETF 代码   |
| count        | -1000      |
| begin        | 开始日期   |
| period       | day        |
| adjust       | 1          |
| ts           | 当前时间戳 |

固定使用 `adjust=1`，即前复权行情。

采集字段：

- tradeDate
- open
- high
- low
- close
- volume

所有外部请求统一封装在 Provider 中，业务逻辑不直接调用外部接口。

## 3. ETF 分类

分类依据为跟踪指数名称 `trackingIndex`。

采用关键词匹配，匹配到第一个分类后立即返回。

| 分类     | 关键词                                                                                                                     |
| -------- | -------------------------------------------------------------------------------------------------------------------------- |
| 农业     | 农业、豆粕、畜牧、粮食                                                                                                     |
| 互联网   | 互联网、港股通科技、港股通中国科技、港股通信息、恒生科技、港股科技                                                         |
| 军工     | 军工、国防、航天、航空、卫星                                                                                               |
| 通信     | 通信                                                                                                                       |
| 传媒游戏 | 传媒、游戏、影视                                                                                                           |
| 电子     | 电子                                                                                                                       |
| 电力     | 电力、电网、基建                                                                                                           |
| 黄金     | 黄金、上海金                                                                                                               |
| 半导体   | 半导体、芯片、集成电路、科创材料、半导                                                                                     |
| AI       | AI、算力、云计算、大数据、人工智能、人工智                                                                                 |
| 科技     | 软件、计算机、全指信息、科技龙头、科技50、中证数据                                                                         |
| 美股     | 纳斯达克、nasdaq、标普500、标普生物、标普石油、美国50、道琼斯                                                              |
| 消费     | 消费、食品、酒、家用电器、旅游                                                                                             |
| 金融     | 非银、证券、银行、金融                                                                                                     |
| 地产     | 地产、建筑                                                                                                                 |
| 海外     | 亚太、德国、东证、日经、巴西、沙特、法国                                                                                   |
| 双创     | 创业大盘、创成长、创业成长、科创100、创业板50、创业板指、创业200、科创创业50、科创50、科创200、科创综指                    |
| 中小盘   | 国证2000、中证2000、中证1000、中证800、中证500                                                                             |
| 大盘     | 中证A500、上证50、沪深300、300成长、成长100、深证100、中国A50、中证A50、深证成指、上证180、上证指数                        |
| 港股     | 恒生指数、国企指数、港股通50                                                                                               |
| 制造     | 机床、机器人、CNIROBOT、机械、船舶                                                                                         |
| 红利     | 红利、高股息、高息                                                                                                         |
| 医       | 医、药、生物、生科                                                                                                         |
| 新能源   | 新能、电池、CNIESBI、光伏、低碳、智汽车                                                                                    |
| 能源     | 有色、稀有金属、稀土、煤炭、石油、油气、天然气、石化、化工、能源、钢铁、建材、工业金属、矿业、资源、上证商品、能化、稀金属 |
| 价值     | 自由现金流、现金流、价值、质量、质量价值、价值质量                                                                         |

未匹配的 ETF 归类为「其他」。

规则要求：

- 分类顺序固定。
- 匹配规则集中维护。
- 大小写不敏感。
- 同一个跟踪指数名称只返回一个分类。

## 4. ETF 筛选规则

### 4.1 基础过滤

以下 ETF 不进入研究池：

1. ETF 代码为空。
2. ETF 名称为空。
3. 跟踪指数代码为空。
4. 跟踪指数名称为空。
5. ETF 规模小于 350,000,000 元。
6. ETF 名称包含「短融」。
7. ETF 名称包含「债」。

### 4.2 黑名单

排除以下 ETF：

- 560170.SH
- 512090.SH
- 159623.SZ
- 512950.SH
- 510810.SH
- 515900.SH

### 4.3 跟踪指数去重

同一跟踪指数只保留一只 ETF：

1. 按 ETF 规模从大到小排序。
2. 按 `indexCode` 去重。
3. 保留规模最大的 ETF。
4. 规模相同时按 ETF 代码升序决定保留对象。

最终结果按规模从大到小排序。

### 4.4 研究池

ETF 基础信息与研究池分开管理：

- ETF 基础信息保存采集到的 ETF 信息。
- 研究池保存通过筛选的 ETF。
- 每次全量采集重新生成研究池。
- 被排除的 ETF 不再参与本次行情采集。

## 5. K 线数据规则

### 5.1 数据范围

只采集日 K。

周 K 和月 K 由日 K 聚合，不单独采集。

### 5.2 复权规则

固定使用前复权：

- 请求参数固定 `adjust=1`。
- 数据库 OHLC 保存前复权价格。
- 不保存另一套不复权行情。
- 所有技术指标、特征、形态和研究统一使用前复权价格。

### 5.3 K 线字段

| 字段      | 类型     | 说明                 |
| --------- | -------- | -------------------- |
| code      | String   | ETF 代码             |
| date      | String   | 交易日期，YYYY-MM-DD |
| open      | Float    | 前复权开盘价         |
| high      | Float    | 前复权最高价         |
| low       | Float    | 前复权最低价         |
| close     | Float    | 前复权收盘价         |
| volume    | Float    | 成交量，单位：份     |
| amount    | Float?   | 成交额，单位：元     |
| source    | String   | 数据来源             |
| fetchedAt | DateTime | 采集时间             |
| updatedAt | DateTime | 更新时间             |

如果接口没有返回成交额，amount 允许为空，不自行估算。

唯一约束：

`code + date`

同一 ETF 同一交易日只能有一条日 K。

### 5.4 周 K 和月 K

由日 K 聚合：

| 字段   | 聚合规则                  |
| ------ | ------------------------- |
| open   | 周期第一根日 K 的 open    |
| high   | 周期内最高 high           |
| low    | 周期内最低 low            |
| close  | 周期最后一根日 K 的 close |
| volume | 周期内 volume 求和        |
| amount | 周期内 amount 求和        |

未结束的周 K 和月 K 可以用于展示，但趋势判断只使用已完成周期。

## 6. 全量采集流程

系统不做增量更新，不做定时调度。

用户每天手动运行一次爬虫脚本，每次执行完整采集。

### 6.1 执行流程

```text
开始全量采集
      |
      v
获取完整 ETF 列表
      |
      v
ETF 分类与筛选
      |
      v
获取研究池全部 ETF 历史日 K
      |
      v
数据解析与标准化
      |
      v
数据质量校验
      |
      v
全部数据准备完成
      |
      v
全量替换数据库数据
      |
      v
记录任务结果
```

### 6.2 ETF 全量采集

1. 获取完整 ETF 列表。
2. 校验接口响应。
3. 标准化 ETF 字段。
4. 计算 ETF 分类。
5. 执行筛选和指数去重。
6. 生成完整 ETF 研究池。

### 6.3 K 线全量采集

对研究池内每只 ETF：

1. 请求完整历史日 K。
2. 每次请求最多获取 1000 根。
3. 使用分页方式获取全部历史数据。
4. 解析 columns 和 items。
5. 标准化日期和数值。
6. 合并分页结果。
7. 按日期去重。
8. 对完整结果执行数据校验。

### 6.4 分页规则

1. 首次 begin 使用当前日期。
2. 获取当前分页数据。
3. 将数据按日期升序整理。
4. 下一页 begin 使用当前分页最早日期。
5. 继续请求，直到返回数据少于 1000 条。
6. 合并所有分页数据。
7. 根据日期去重。
8. 最终按日期升序保存。

不能使用固定删除最后两条 K 线的方式处理分页重复。

### 6.5 全量替换

所有数据采集和校验完成后，才允许替换数据库数据。

替换规则：

- ETF 表替换为本次完整采集结果。
- Kline 表替换为本次研究池内 ETF 的完整历史行情。
- 不在本次研究池内的 ETF 不保留在当前业务数据中。
- 不保留旧数据中已经不存在的 K 线。
- 数据替换必须具备事务保护。
- 替换失败时回滚，保留原有完整数据。

如果某只 ETF 请求失败、返回异常空数据或校验失败：

- 本次全量任务标记为失败。
- 不允许用不完整数据覆盖原有数据库。
- 记录失败 ETF 和异常原因。
- 修复数据源问题后重新运行完整采集。

**禁止在采集开始时清空数据库。**

## 7. 数据写入前校验

所有数据必须在写入数据库之前完成校验。

### 7.1 ETF 校验

- code 不为空。
- name 不为空。
- indexCode 不为空。
- indexName 不为空。
- scale 为有效非负数。
- premiumRate 如果存在，必须是有效数值。

### 7.2 K 线字段校验

- date 必须有效。
- OHLC 必须是有限数值。
- OHLC 必须大于 0。
- volume 必须是有限数值且大于等于 0。
- amount 如果存在，必须是有限数值且大于等于 0。

### 7.3 OHLC 关系校验

必须满足：

- high >= open
- high >= close
- low <= open
- low <= close
- high >= low

不满足条件的数据拒绝进入本次全量结果。

### 7.4 日期校验

- 同一 ETF 同一日期只能有一条 K 线。
- 日期必须是有效交易日期。
- 不允许未来日期。
- 不根据自然日判断交易日是否缺失。

### 7.5 空数据校验

- ETF 列表为空：任务失败。
- 研究池为空：任务失败。
- 单只 ETF 历史 K 线为空：任务失败。
- 单只 ETF 历史 K 线解析异常：任务失败。

不能把异常空数据当成正常的空历史行情。

### 7.6 异常记录

异常类型：

- INVALID_DATE
- INVALID_PRICE
- INVALID_VOLUME
- INVALID_AMOUNT
- INVALID_OHLC
- DUPLICATE_KLINE
- EMPTY_RESPONSE
- SOURCE_ERROR

异常记录包含：

- ETF 代码
- 交易日期（如果可以解析）
- 异常类型
- 异常详情
- 采集任务 ID
- 创建时间

## 8. 数据库模型

使用 Prisma + SQLite。

数据库路径：

`src/prisma/data/etf-trend-monitor.db`

### 8.1 Etf

保存 ETF 基础信息。

字段：

- code：主键
- name：名称
- indexCode：跟踪指数代码
- indexName：跟踪指数名称
- category：分类
- scale：规模，单位元
- premiumRate：溢价率，可空
- inUniverse：是否进入研究池
- createdAt
- updatedAt

### 8.2 Kline

保存前复权日 K。

字段：

- id
- code
- date
- open
- high
- low
- close
- volume
- amount
- source
- fetchedAt
- updatedAt

约束：

- `@@unique([code, date])`
- code 建立索引。
- date 建立索引。

### 8.3 DataSyncRun

记录每次全量采集任务。

字段：

- id
- type
- status
- totalCount
- successCount
- failureCount
- message
- startedAt
- finishedAt
- createdAt

任务类型固定为：

- FULL_SYNC

任务状态：

- RUNNING
- SUCCESS
- FAILED

### 8.4 DataIssue

记录数据异常。

字段：

- id
- code
- date
- type
- severity
- message
- details
- syncRunId
- createdAt

## 9. 核心接口与脚本

### 9.1 数据查询接口

- `GET /api/etfs`：获取研究池 ETF 列表。
- `GET /api/etfs/:code`：获取 ETF 详情。
- `GET /api/etfs/:code/klines`：获取 ETF 日 K。
- `GET /api/data/sync/runs`：获取全量采集记录。
- `GET /api/data/sync/runs/:id`：获取采集任务详情。
- `GET /api/data/issues`：获取数据异常。

### 9.2 采集脚本

只提供一个主要执行入口：

`npm run data:sync`

执行完整流程：

1. 获取 ETF 列表。
2. 分类和筛选。
3. 获取全部研究池 ETF 的完整历史日 K。
4. 校验全部数据。
5. 全量替换数据库。
6. 记录任务结果。

不提供以下独立机制：

- 增量更新。
- 定时更新。
- 日期范围修复。
- 单只 ETF 增量更新。
- 自动补缺。

## 10. Provider 设计

统一封装行情数据源。

核心方法：

- `getEtfList()`
- `getDailyKlines({ code, begin, count })`
- `getProviderName()`

Provider 负责：

- HTTP 请求。
- 请求参数。
- 外部响应解析。
- 分页数据获取。
- 数据字段标准化。
- 请求失败处理。

业务服务负责：

- ETF 分类和筛选。
- 数据校验。
- 全量数据替换。
- 任务记录。

更换数据源时，只需要新增或替换 Provider，不修改业务逻辑。

## 11. 目录结构

```text
src/
├── data/
│   ├── providers/
│   │   ├── market-data.provider.ts
│   │   └── hongsehuojian.provider.ts
│   ├── services/
│   │   ├── etf.service.ts
│   │   ├── kline.service.ts
│   │   └── sync.service.ts
│   ├── validators/
│   │   ├── etf.validator.ts
│   │   └── kline.validator.ts
│   ├── repositories/
│   │   ├── etf.repository.ts
│   │   ├── kline.repository.ts
│   │   └── data-issue.repository.ts
│   ├── scripts/
│   │   └── sync.ts
│   └── types/
│       └── index.ts
│
├── prisma/
│   ├── schema.prisma
│   └── data/
│
└── ...
```

## 12. 开发任务

### Task 1：数据库

- 创建 Etf 模型。
- 创建 Kline 模型。
- 创建 DataSyncRun 模型。
- 创建 DataIssue 模型。
- 完成 Prisma Migration。

### Task 2：行情 Provider

- 实现 ETF 列表请求。
- 实现日 K 请求。
- 实现完整历史分页。
- 实现外部字段标准化。
- 处理请求失败和空响应。

### Task 3：ETF 管理

- 实现 ETF 分类。
- 实现 ETF 过滤。
- 实现跟踪指数去重。
- 生成完整研究池。

### Task 4：历史行情采集

- 实现全部研究池 ETF 的完整历史采集。
- 实现分页合并和去重。
- 实现数据标准化。

### Task 5：数据校验

- 实现 ETF 字段校验。
- 实现 K 线字段校验。
- 实现 OHLC 关系校验。
- 实现重复日期处理。
- 实现异常记录。

### Task 6：全量替换

- 完成全部数据采集后再开始替换。
- 实现数据库事务保护。
- 实现失败回滚。
- 确保采集失败不会破坏原有数据。

### Task 7：脚本和查询接口

- 实现 `npm run data:sync`。
- 实现 ETF 查询接口。
- 实现日 K 查询接口。
- 实现任务和异常查询接口。

## 13. 验收标准

1. 可以获取完整 ETF 列表。
2. ETF 分类和筛选符合定义规则。
3. 可以获取研究池所有 ETF 的完整历史前复权日 K。
4. 分页结果完整且没有重复日期。
5. 所有数据在写入前完成校验。
6. 数据库每次执行后只保留本次完整采集的数据。
7. 采集失败或校验失败时不会覆盖原有完整数据。
8. 全量替换具备事务保护。
9. 可以查询每次全量采集的执行结果。
10. 可以查看数据异常及对应 ETF。
11. 只需要运行 `npm run data:sync` 即可完成全部数据采集。

本模块完成后，为 Indicator Engine 提供完整、统一的 ETF 前复权日 K 数据。
