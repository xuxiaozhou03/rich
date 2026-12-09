import type { MarketDataProvider } from "../providers/market-data.provider.js";
import { MarketDataProviderError } from "../providers/market-data.provider.js";
import { DataIssueRepository } from "../repositories/data-issue.repository.js";
import { DataRepository } from "../repositories/data.repository.js";
import { DataSyncRunRepository } from "../repositories/data-sync-run.repository.js";
import type {
  DataIssueInput,
  FullSyncResult,
  StoredKline,
} from "../types/index.js";
import { EtfService } from "./etf.service.js";
import { KlineService } from "./kline.service.js";

class FullSyncFailedError extends Error {
  constructor(
    message: string,
    readonly runId: string,
    readonly cause?: unknown,
  ) {
    super(message, { cause });
    this.name = "FullSyncFailedError";
  }
}

const toIssue = (error: unknown): DataIssueInput => {
  if (error instanceof MarketDataProviderError) {
    return {
      code: error.code,
      date: null,
      type: error.issueType,
      severity: "ERROR",
      message: error.message,
      details: error.details ?? null,
    };
  }

  return {
    code: null,
    date: null,
    type: "SOURCE_ERROR",
    severity: "ERROR",
    message: "全量数据采集失败",
    details: error instanceof Error ? error.message : String(error),
  };
};

export class SyncService {
  private readonly etfService = new EtfService();
  private readonly klineService: KlineService;

  constructor(
    private readonly provider: MarketDataProvider,
    private readonly dataRepository = new DataRepository(),
    private readonly runRepository = new DataSyncRunRepository(),
    private readonly issueRepository = new DataIssueRepository(),
  ) {
    this.klineService = new KlineService(provider);
  }

  async runFullSync(): Promise<FullSyncResult> {
    const startedAt = new Date();
    const run = await this.runRepository.start(startedAt);
    let totalCount = 0;
    let successCount = 0;
    let failureCount = 0;
    let klineCount = 0;

    try {
      const providerEtfs = await this.provider.getEtfList();
      const etfResult = this.etfService.process(providerEtfs);
      totalCount = etfResult.universe.length;

      if (etfResult.issues.length > 0) {
        await this.issueRepository.createMany(run.id, etfResult.issues);
        failureCount = 1;
        throw new Error("ETF 基础数据校验失败");
      }
      if (etfResult.universe.length === 0) {
        const issue: DataIssueInput = {
          code: null,
          date: null,
          type: "EMPTY_RESPONSE",
          severity: "ERROR",
          message: "ETF 研究池为空",
        };
        await this.issueRepository.createMany(run.id, [issue]);
        failureCount = 1;
        throw new Error(issue.message);
      }

      const klineResults = await this.klineService.fetchForUniverse(
        etfResult.universe,
      );
      const issues = klineResults.flatMap((result) => result.issues);
      await this.issueRepository.createMany(run.id, issues);

      successCount = klineResults.filter(
        (result) => result.issues.length === 0,
      ).length;
      failureCount = totalCount - successCount;
      if (failureCount > 0) {
        throw new Error(
          `${failureCount} 只 ETF 的历史 K 线采集或校验失败`,
        );
      }

      const klines: StoredKline[] = klineResults.flatMap(
        (result) => result.klines,
      );
      await this.dataRepository.replaceAll(etfResult.etfs, klines);
      klineCount = klines.length;

      const finishedAt = new Date();
      await this.runRepository.finish(run.id, {
        status: "SUCCESS",
        totalCount,
        successCount,
        failureCount: 0,
        message: `全量采集成功：${totalCount} 只 ETF，${klineCount} 条日 K`,
        finishedAt,
      });

      return {
        runId: run.id,
        totalCount,
        successCount,
        failureCount: 0,
        klineCount,
        startedAt,
        finishedAt,
      };
    } catch (error) {
      const finishedAt = new Date();
      await this.issueRepository.createMany(run.id, [toIssue(error)]);
      await this.runRepository.finish(run.id, {
        status: "FAILED",
        totalCount,
        successCount,
        failureCount: failureCount === 0 ? 1 : failureCount,
        message: error instanceof Error ? error.message : String(error),
        finishedAt,
      });
      throw new FullSyncFailedError(
        error instanceof Error ? error.message : String(error),
        run.id,
        error,
      );
    }
  }
}
