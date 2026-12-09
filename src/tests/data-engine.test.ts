import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  DataIssueInput,
  DailyKline,
  EtfRecord,
  ProviderEtf,
  StoredKline,
} from "../data/types/index.js";
import { HongsehuojianProvider } from "../data/providers/hongsehuojian.provider.js";
import { EtfService, classifyEtf } from "../data/services/etf.service.js";
import { SyncService } from "../data/services/sync.service.js";
import { validateKline } from "../data/validators/kline.validator.js";

const providerEtf = (
  overrides: Partial<ProviderEtf> = {},
): ProviderEtf => ({
  code: "510300.SH",
  name: "沪深300ETF",
  indexCode: "000300.SH",
  indexName: "沪深300",
  scale: 500_000_000,
  premiumRate: 0,
  ...overrides,
});

const kline = (overrides: Partial<DailyKline> = {}): DailyKline => ({
  code: "510300.SH",
  date: "2026-12-08",
  open: 4,
  high: 4.2,
  low: 3.9,
  close: 4.1,
  volume: 1000,
  amount: 4100,
  ...overrides,
});

describe("ETF classification and universe", () => {
  it("uses category priority and case-insensitive matching", () => {
    assert.equal(classifyEtf("恒生科技指数"), "互联网");
    assert.equal(classifyEtf("纳斯达克100"), "美股");
    assert.equal(classifyEtf("NASDAQ100"), "美股");
    assert.equal(classifyEtf("科创50"), "双创");
    assert.equal(classifyEtf("未知指数"), "其他");
  });

  it("filters, deduplicates by index, and keeps the largest ETF", () => {
    const result = new EtfService().process([
      providerEtf({
        code: "510300.SH",
        name: "沪深300ETF小",
        scale: 400_000_000,
      }),
      providerEtf({
        code: "159919.SZ",
        name: "沪深300ETF大",
        scale: 900_000_000,
      }),
      providerEtf({
        code: "159001.SZ",
        name: "短融ETF",
        indexCode: "SHORT.SH",
        scale: 2_000_000_000,
      }),
      providerEtf({
        code: "512090.SH",
        name: "黑名单ETF",
        indexCode: "BLACK.SH",
        scale: 2_000_000_000,
      }),
      providerEtf({
        code: "000001.SZ",
        name: "规模过小",
        indexCode: "SMALL.SH",
        scale: 300_000_000,
      }),
    ]);

    assert.deepEqual(
      result.universe.map((item) => item.code),
      ["159919.SZ"],
    );
    assert.equal(
      result.etfs.find((item) => item.code === "159919.SZ")?.inUniverse,
      true,
    );
    assert.equal(
      result.etfs.find((item) => item.code === "510300.SH")?.inUniverse,
      false,
    );
    assert.equal(result.issues.length, 0);
  });
});

describe("Kline validation", () => {
  it("accepts valid rows", () => {
    assert.deepEqual(validateKline("510300.SH", [kline()], "2026-12-09"), []);
  });

  it("reports every required quality category", () => {
    const issues = validateKline(
      "510300.SH",
      [
        kline({ date: "2026-02-30", open: 0 }),
        kline({ date: "2026-12-09", volume: -1 }),
        kline({ date: "2026-12-10", amount: -1 }),
        kline({ date: "2026-12-11", high: 3.5 }),
        kline({ date: "2026-12-11" }),
      ],
      "2026-12-09",
    );
    const types = new Set(issues.map((item) => item.type));

    assert.ok(types.has("INVALID_DATE"));
    assert.ok(types.has("INVALID_PRICE"));
    assert.ok(types.has("INVALID_VOLUME"));
    assert.ok(types.has("INVALID_AMOUNT"));
    assert.ok(types.has("INVALID_OHLC"));
    assert.ok(types.has("DUPLICATE_KLINE"));
  });
});

describe("Hongsehuojian provider", () => {
  it("fetches and merges overlapping pages by date", async () => {
    let requestCount = 0;
    const fetchImplementation = (async (input: string | URL | Request) => {
      requestCount += 1;
      const url = new URL(String(input));
      assert.equal(url.searchParams.get("adjust"), "1");
      assert.equal(url.searchParams.get("count"), "-1000");

      const begin = url.searchParams.get("begin");
      const rows =
        begin === "20261209"
          ? Array.from({ length: 1000 }, (_, index) => {
              const date = new Date(Date.UTC(2024, 0, 1 + index));
              return kline({
                date: date.toISOString().slice(0, 10),
                code: "510300.SH",
              });
            })
          : [
              kline({ date: "2020-01-02", code: "510300.SH" }),
              kline({ date: "2024-01-01", code: "510300.SH" }),
            ];

      return new Response(
        JSON.stringify({
          code: "200",
          data: {
            columns:
              "week,tradeDate,open,high,low,close,volume,amount,change,changePercent",
            items: rows
              .map(
                (row) =>
                  `星期一,${row.date},${row.open},${row.high},${row.low},${row.close},${row.volume},${row.amount},0,0`,
              )
              .join(";"),
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof fetch;

    const provider = new HongsehuojianProvider(
      fetchImplementation,
      () => new Date("2026-12-09T03:00:00.000Z"),
    );
    const rows = await provider.getCompleteDailyKlines("510300.SH");

    assert.equal(requestCount, 2);
    assert.equal(rows.length, 1001);
    assert.equal(rows[0]?.date, "2020-01-02");
    assert.equal(new Set(rows.map((row) => row.date)).size, rows.length);
  });
});

describe("Full sync safety", () => {
  it("does not replace data when one ETF fails validation", async () => {
    let replaced = false;
    let runStatus = "";
    const provider = {
      async getEtfList() {
        return [providerEtf()];
      },
      async getDailyKlines() {
        return [];
      },
      async getCompleteDailyKlines() {
        return [kline({ high: 1 })];
      },
      getProviderName() {
        return "test";
      },
    };
    const dataRepository = {
      async replaceAll(_etfs: EtfRecord[], _klines: StoredKline[]) {
        replaced = true;
        return { etfCount: 1, klineCount: 1 };
      },
    };
    const runRepository = {
      async start(startedAt: Date) {
        return {
          id: "run-1",
          type: "FULL_SYNC",
          status: "RUNNING",
          totalCount: 0,
          successCount: 0,
          failureCount: 0,
          message: null,
          startedAt,
          finishedAt: null,
          createdAt: startedAt,
        };
      },
      async finish(
        _id: string,
        result: { status: "SUCCESS" | "FAILED" },
      ) {
        runStatus = result.status;
        return {};
      },
    };
    const issueRepository = {
      async createMany(_runId: string, _issues: DataIssueInput[]) {
        return { count: 1 };
      },
    };

    const service = new SyncService(
      provider,
      dataRepository as never,
      runRepository as never,
      issueRepository as never,
    );

    await assert.rejects(() => service.runFullSync());
    assert.equal(replaced, false);
    assert.equal(runStatus, "FAILED");
  });
});
