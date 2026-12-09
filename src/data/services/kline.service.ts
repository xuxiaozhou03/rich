import {
  MarketDataProviderError,
  type MarketDataProvider,
} from "../providers/market-data.provider.js";
import type {
  DataIssueInput,
  EtfRecord,
  KlineFetchResult,
  StoredKline,
} from "../types/index.js";
import { validateKline } from "../validators/kline.validator.js";

export class KlineService {
  constructor(private readonly provider: MarketDataProvider) {}

  async fetchForUniverse(etfs: EtfRecord[]): Promise<KlineFetchResult[]> {
    const results: KlineFetchResult[] = [];

    for (const etf of etfs) {
      try {
        const fetchedAt = new Date();
        const rows = await this.provider.getCompleteDailyKlines(etf.code);
        const issues = validateKline(etf.code, rows);
        if (issues.length > 0) {
          results.push({ code: etf.code, klines: [], issues });
          continue;
        }

        const klines: StoredKline[] = rows.map((row) => ({
          ...row,
          source: this.provider.getProviderName(),
          fetchedAt,
        }));
        results.push({ code: etf.code, klines, issues: [] });
      } catch (error) {
        const issues: DataIssueInput[] =
          error instanceof MarketDataProviderError
            ? [
                {
                  code: error.code ?? etf.code,
                  date: null,
                  type: error.issueType,
                  severity: "ERROR",
                  message: error.message,
                  details: error.details ?? null,
                },
              ]
            : [
                {
                  code: etf.code,
                  date: null,
                  type: "SOURCE_ERROR",
                  severity: "ERROR",
                  message: "ETF 行情采集失败",
                  details: error instanceof Error ? error.message : String(error),
                },
              ];
        results.push({ code: etf.code, klines: [], issues });
      }
    }

    return results;
  }
}
