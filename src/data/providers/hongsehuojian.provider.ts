import {
  MarketDataProviderError,
  type DailyKlineRequest,
  type MarketDataProvider,
} from "./market-data.provider.js";
import type { DailyKline, ProviderEtf } from "../types/index.js";

const BASE_URL = "https://hongsehuojian.com/fundex-quote";
const ETF_LIST_PATH = "/allPage/findListByEtf";
const KLINE_PATH = "/line/kline";
const PAGE_SIZE = 1000;

type FetchImplementation = typeof fetch;

interface HongsehuojianEtf {
  securityCode?: unknown;
  securityName?: unknown;
  scale?: unknown;
  trackIndex?: unknown;
  trackingIndex?: unknown;
  premiumRate?: unknown;
}

interface ApiEnvelope<T> {
  code?: unknown;
  msg?: unknown;
  data?: T;
}

interface EtfListPayload {
  data?: HongsehuojianEtf[];
}

interface KlinePayload {
  columns?: unknown;
  items?: unknown;
}

const asString = (value: unknown): string | null => {
  if (typeof value !== "string") {
    return null;
  }
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
};

const asNumber = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseRequiredNumber = (value: string | undefined): number =>
  value === undefined || value.trim() === "" ? Number.NaN : Number(value);

const toRequestDate = (date: Date): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${values.year}${values.month}${values.day}`;
};

const toIsoDate = (value: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return value.trim();
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return value.trim();
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
};

const klineIdentity = (row: DailyKline): string =>
  JSON.stringify([
    row.code,
    row.date,
    row.open,
    row.high,
    row.low,
    row.close,
    row.volume,
    row.amount,
  ]);

export class HongsehuojianProvider implements MarketDataProvider {
  constructor(
    private readonly fetchImplementation: FetchImplementation = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  getProviderName(): string {
    return "hongsehuojian";
  }

  async getEtfList(): Promise<ProviderEtf[]> {
    const url =
      `${BASE_URL}${ETF_LIST_PATH}?classA=&classB=&orderBy=l.scale` +
      "&order=desc&searchValue=&isSelected=&pageNo=1&pageSize=2000&position=";
    const envelope = await this.requestJson<EtfListPayload>(url);

    if (!envelope.data || !Array.isArray(envelope.data.data)) {
      throw new MarketDataProviderError("ETF 列表响应结构异常", {
        issueType: "SOURCE_ERROR",
        details: JSON.stringify(envelope).slice(0, 1000),
      });
    }

    if (envelope.data.data.length === 0) {
      throw new MarketDataProviderError("ETF 列表为空", {
        issueType: "EMPTY_RESPONSE",
      });
    }

    return envelope.data.data
      .filter((item) => item.scale)
      .map((item) => ({
        code: asString(item.securityCode),
        name: asString(item.securityName),
        scale: asNumber(item.scale),
        indexCode: asString(item.trackIndex),
        indexName: asString(item.trackingIndex),
        premiumRate: asNumber(item.premiumRate),
      }));
  }

  async getDailyKlines(request: DailyKlineRequest): Promise<DailyKline[]> {
    const { code, begin, count } = request;
    if (!Number.isInteger(count) || count <= 0 || count > PAGE_SIZE) {
      throw new MarketDataProviderError(`无效的分页数量: ${count}`, {
        code,
      });
    }

    const params = new URLSearchParams({
      securityCode: code,
      count: `-${count}`,
      begin,
      period: "day",
      adjust: "1",
      ts: String(this.now().getTime()),
    });
    const envelope = await this.requestJson<KlinePayload>(
      `${BASE_URL}${KLINE_PATH}?${params.toString()}`,
      code,
    );

    if (!envelope.data) {
      throw new MarketDataProviderError("K 线响应缺少 data", {
        code,
        issueType: "SOURCE_ERROR",
      });
    }

    const columnsValue = envelope.data.columns;
    if (typeof columnsValue !== "string" || columnsValue.trim() === "") {
      throw new MarketDataProviderError("K 线 columns 为空或格式异常", {
        code,
        issueType: "SOURCE_ERROR",
      });
    }

    if (typeof envelope.data.items !== "string") {
      throw new MarketDataProviderError("K 线 items 格式异常", {
        code,
        issueType: "SOURCE_ERROR",
      });
    }

    if (envelope.data.items.trim() === "") {
      return [];
    }

    const columns = columnsValue.split(",").map((column) => column.trim());
    const requiredColumns = [
      "tradeDate",
      "open",
      "high",
      "low",
      "close",
      "volume",
    ];
    const missingColumns = requiredColumns.filter(
      (column) => !columns.includes(column),
    );
    if (missingColumns.length > 0) {
      throw new MarketDataProviderError(
        `K 线响应缺少字段: ${missingColumns.join(", ")}`,
        { code, issueType: "SOURCE_ERROR" },
      );
    }

    return envelope.data.items
      .split(";")
      .filter((item) => item.trim() !== "")
      .map((item) => {
        const values = item.split(",");
        const valueByColumn = new Map<string, string>();
        columns.forEach((column, index) => {
          valueByColumn.set(column, values[index]?.trim() ?? "");
        });

        const rawDate = valueByColumn.get("tradeDate") ?? "";
        const rawAmount = valueByColumn.get("amount");
        return {
          code,
          date: toIsoDate(rawDate),
          open: parseRequiredNumber(valueByColumn.get("open")),
          high: parseRequiredNumber(valueByColumn.get("high")),
          low: parseRequiredNumber(valueByColumn.get("low")),
          close: parseRequiredNumber(valueByColumn.get("close")),
          volume: parseRequiredNumber(valueByColumn.get("volume")),
          amount:
            rawAmount === undefined || rawAmount === ""
              ? null
              : Number(rawAmount),
        };
      });
  }

  async getCompleteDailyKlines(code: string): Promise<DailyKline[]> {
    const merged = new Map<string, DailyKline>();
    let begin = toRequestDate(this.now());
    let isFirstPage = true;

    while (true) {
      const page = await this.getDailyKlines({
        code,
        begin,
        count: PAGE_SIZE,
      });

      if (page.length === 0) {
        if (isFirstPage) {
          throw new MarketDataProviderError("ETF 历史 K 线为空", {
            code,
            issueType: "EMPTY_RESPONSE",
          });
        }
        break;
      }

      for (const row of page) {
        const existing = merged.get(row.date);
        if (existing && klineIdentity(existing) !== klineIdentity(row)) {
          throw new MarketDataProviderError(
            `K 线分页返回同日期冲突数据: ${row.date}`,
            {
              code,
              issueType: "DUPLICATE_KLINE",
              details: `${klineIdentity(existing)} != ${klineIdentity(row)}`,
            },
          );
        }
        merged.set(row.date, row);
      }

      isFirstPage = false;
      if (page.length < PAGE_SIZE) {
        break;
      }

      const validDates = page
        .map((row) => row.date)
        .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date));
      const earliest = validDates.sort()[0];
      if (!earliest) {
        throw new MarketDataProviderError("K 线分页无法确定下一页起点", {
          code,
          issueType: "INVALID_DATE",
        });
      }

      const nextBegin = earliest.replaceAll("-", "");
      if (nextBegin >= begin) {
        throw new MarketDataProviderError("K 线分页没有向前推进", {
          code,
          issueType: "SOURCE_ERROR",
          details: `当前 begin=${begin}, 下一页 begin=${nextBegin}`,
        });
      }
      begin = nextBegin;
    }

    const result = [...merged.values()].sort((left, right) =>
      left.date.localeCompare(right.date),
    );
    if (result.length === 0) {
      throw new MarketDataProviderError("ETF 历史 K 线为空", {
        code,
        issueType: "EMPTY_RESPONSE",
      });
    }

    return result;
  }

  private async requestJson<T>(
    url: string,
    code?: string,
  ): Promise<ApiEnvelope<T>> {
    let response: Response;
    try {
      response = await this.fetchImplementation(url, {
        method: "GET",
        headers: {
          accept: "application/json, text/plain, */*",
          "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
          "cache-control": "no-cache",
          pragma: "no-cache",
          pro: "RedRocket-PC",
          ...(code
            ? {
                Referer:
                  "https://hongsehuojian.com/index/h5/fundexh5bai/index.html",
              }
            : {}),
        },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      throw new MarketDataProviderError("行情接口请求失败", {
        code,
        issueType: "SOURCE_ERROR",
        details: error instanceof Error ? error.message : String(error),
        cause: error,
      });
    }

    if (!response.ok) {
      throw new MarketDataProviderError(
        `行情接口返回 HTTP ${response.status}`,
        {
          code,
          issueType: "SOURCE_ERROR",
          details: response.statusText,
        },
      );
    }

    let envelope: ApiEnvelope<T>;
    try {
      envelope = (await response.json()) as ApiEnvelope<T>;
    } catch (error) {
      throw new MarketDataProviderError("行情接口返回内容不是有效 JSON", {
        code,
        issueType: "SOURCE_ERROR",
        cause: error,
      });
    }

    if (String(envelope.code) !== "200") {
      throw new MarketDataProviderError(
        `行情接口业务失败: ${String(envelope.msg ?? "未知错误")}`,
        {
          code,
          issueType: "SOURCE_ERROR",
          details: JSON.stringify(envelope).slice(0, 1000),
        },
      );
    }

    return envelope;
  }
}
