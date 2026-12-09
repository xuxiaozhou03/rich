import { prisma } from "../../data/prisma.js";
import { EtfRepository } from "../../data/repositories/etf.repository.js";
import { KlineRepository } from "../../data/repositories/kline.repository.js";
import { klineAggregationService } from "../../data/services/kline-aggregation.service.js";
import { featureService } from "../../features/index.js";
import { indicatorService } from "../../indicators/index.js";
import type { KlinePeriod } from "../../indicators/index.js";
import { PatternRepository } from "../../patterns/index.js";
import { TrendRepository } from "../../patterns/index.js";
import type {
  PatternEvent,
  TrendState,
} from "../../patterns/index.js";
import { OutcomeRepository } from "../../outcomes/index.js";
import {
  ResearchExperimentService,
  ResearchRepository,
  ResearchService,
} from "../../research/index.js";
import type { ResearchGroupResult } from "../../research/index.js";
import type {
  ResearchExperiment,
  ResearchRun,
} from "../../research/index.js";
import type {
  MonitorEtfDetail,
  MonitorEtfItem,
  MonitorExperimentDetail,
  MonitorPatternDetail,
  MonitorResearchDetail,
  MonitorSummary,
  PaginatedResult,
  Resonance,
} from "../types/index.js";

interface LatestTrendRow {
  code: string;
  date: string;
  period: string;
  direction: string;
  phase: string;
  trendValues: string;
}

interface LatestKlineRow {
  code: string;
  date: string;
  close: number;
}

const paginate = <T>(
  items: T[],
  page = 1,
  pageSize = 20,
): PaginatedResult<T> => {
  const safePage = Math.max(1, page);
  const safeSize = Math.min(100, Math.max(1, pageSize));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    total: items.length,
    page: safePage,
    pageSize: safeSize,
  };
};

const isBullish = (state: TrendState | null): boolean =>
  state?.direction === "bullish" ||
  state?.direction === "strong_bullish";

const isBearish = (state: TrendState | null): boolean =>
  state?.direction === "bearish" ||
  state?.direction === "strong_bearish";

const resonanceOf = (
  daily: TrendState | null,
  weekly: TrendState | null,
  monthly: TrendState | null,
): Resonance => {
  if (!daily || !weekly || !monthly) {
    return "insufficient";
  }
  if (isBullish(daily) && isBullish(weekly) && isBullish(monthly)) {
    return "bullish";
  }
  if (isBearish(daily) && isBearish(weekly) && isBearish(monthly)) {
    return "bearish";
  }
  return "mixed";
};

const trendRank: Record<string, number> = {
  strong_bullish: 0,
  bullish: 1,
  sideways: 2,
  bearish: 3,
  strong_bearish: 4,
  insufficient: 5,
};

export class MonitorService {
  private readonly etfRepository = new EtfRepository();
  private readonly klineRepository = new KlineRepository();
  private readonly trendRepository = new TrendRepository();
  private readonly patternRepository = new PatternRepository();
  private readonly outcomeRepository = new OutcomeRepository();
  private readonly researchService = new ResearchService();
  private readonly researchRepository = new ResearchRepository();
  private readonly experimentService = new ResearchExperimentService();

  async listEtfs(query: {
    category?: string;
    direction?: string;
    phase?: string;
    patternId?: string;
    resonance?: string;
    hasActivePattern?: boolean;
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: string;
  }): Promise<PaginatedResult<MonitorEtfItem>> {
    const items = await this.currentItems();
    const filtered = items.filter((item) => {
      if (query.category && item.category !== query.category) {
        return false;
      }
      if (query.direction && item.mainDirection !== query.direction) {
        return false;
      }
      if (query.phase && item.mainPhase !== query.phase) {
        return false;
      }
      if (
        query.patternId &&
        !item.activePatterns.some(
          (pattern) => pattern.patternId === query.patternId,
        )
      ) {
        return false;
      }
      if (query.resonance && item.resonance !== query.resonance) {
        return false;
      }
      if (
        query.hasActivePattern !== undefined &&
        (item.activePatterns.length > 0) !== query.hasActivePattern
      ) {
        return false;
      }
      return true;
    });
    const multiplier = query.sortOrder === "desc" ? -1 : 1;
    const sortBy = query.sortBy ?? "trend";
    filtered.sort((left, right) => {
      if (sortBy === "scale") {
        return (left.scale - right.scale) * multiplier;
      }
      if (sortBy === "code") {
        return left.code.localeCompare(right.code) * multiplier;
      }
      if (sortBy === "pattern") {
        return (
          (left.activePatterns.length - right.activePatterns.length) *
          multiplier
        );
      }
      const rank =
        (trendRank[left.mainDirection] ?? 5) -
        (trendRank[right.mainDirection] ?? 5);
      if (rank !== 0) {
        return rank * multiplier;
      }
      const patterns =
        right.activePatterns.length - left.activePatterns.length;
      if (patterns !== 0) {
        return patterns;
      }
      return left.code.localeCompare(right.code);
    });
    return paginate(filtered, query.page, query.pageSize);
  }

  async summary(): Promise<MonitorSummary> {
    const items = await this.currentItems();
    return {
      totalEtfs: items.length,
      strongBullish: items.filter(
        (item) => item.mainDirection === "strong_bullish",
      ).length,
      bullish: items.filter((item) => item.mainDirection === "bullish")
        .length,
      sideways: items.filter((item) => item.mainDirection === "sideways")
        .length,
      bearish: items.filter((item) => item.mainDirection === "bearish")
        .length,
      strongBearish: items.filter(
        (item) => item.mainDirection === "strong_bearish",
      ).length,
      insufficient: items.filter(
        (item) => item.mainDirection === "insufficient",
      ).length,
      activePatternCount: items.reduce(
        (sum, item) => sum + item.activePatterns.length,
        0,
      ),
    };
  }

  async etfDetail(code: string): Promise<MonitorEtfDetail | null> {
    const etf = await this.etfRepository.findUniverseByCode(code);
    if (!etf) {
      return null;
    }
    const [latest, dailyTrend, weeklyTrend, monthlyTrend] = await Promise.all([
      this.klineRepository.findLatestByCode(code),
      this.trendRepository.findLatest(code, "day"),
      this.trendRepository.findLatest(code, "week"),
      this.trendRepository.findLatest(code, "month"),
    ]);
    return {
      etf: {
        code: etf.code,
        name: etf.name,
        category: etf.category,
        indexCode: etf.indexCode,
        indexName: etf.indexName,
        scale: etf.scale,
        premiumRate: etf.premiumRate,
      },
      latestDate: latest?.date ?? null,
      latestClose: latest?.close ?? null,
      dailyTrend,
      weeklyTrend,
      monthlyTrend,
    };
  }

  async klines(
    code: string,
    period: KlinePeriod,
    startDate?: string,
    endDate?: string,
  ) {
    const daily = await this.klineRepository.findByCode(
      code,
      undefined,
      endDate,
    );
    const rows = klineAggregationService.aggregate(daily, period);
    return rows.filter(
      (row) =>
        (!startDate || row.date >= startDate) &&
        (!endDate || row.date <= endDate),
    );
  }

  async indicators(
    code: string,
    period: KlinePeriod,
    startDate?: string,
    endDate?: string,
  ) {
    const klines = await this.klines(code, period, undefined, endDate);
    return indicatorService
      .calculate({ klines, period })
      .filter(
        (point) =>
          (!startDate || point.date >= startDate) &&
          (!endDate || point.date <= endDate),
      );
  }

  async features(
    code: string,
    period: KlinePeriod,
    startDate?: string,
    endDate?: string,
  ) {
    const klines = await this.klines(code, period, undefined, endDate);
    const indicators = indicatorService.calculate({ klines, period });
    return featureService
      .calculate({ code, period, klines, indicators })
      .filter(
        (point) =>
          (!startDate || point.date >= startDate) &&
          (!endDate || point.date <= endDate),
      );
  }

  async trends(
    code: string,
    period: KlinePeriod,
    startDate?: string,
    endDate?: string,
  ) {
    const rows = await this.trendRepository.findByCode(code, period);
    return rows.filter(
      (row) =>
        (!startDate || row.date >= startDate) &&
        (!endDate || row.date <= endDate),
    );
  }

  async patterns(
    code: string,
    query: {
      patternId?: string;
      status?: string;
      startDate?: string;
      endDate?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<PaginatedResult<PatternEvent>> {
    const rows = await this.patternRepository.list({ code });
    return paginate(
      rows.filter(
        (event) =>
          (!query.patternId || event.patternId === query.patternId) &&
          (!query.status || event.status === query.status) &&
          (!query.startDate || event.triggerDate >= query.startDate) &&
          (!query.endDate || event.triggerDate <= query.endDate),
      ),
      query.page,
      query.pageSize,
    );
  }

  async patternDetail(id: string): Promise<MonitorPatternDetail | null> {
    const event = await this.patternRepository.findById(id);
    if (!event) {
      return null;
    }
    const [outcome, trends] = await Promise.all([
      this.outcomeRepository.findByEventId(id),
      this.trendRepository.findByCode(event.code, "week"),
    ]);
    const trend =
      [...trends]
        .reverse()
        .find((item) => item.date <= event.triggerDate) ?? null;
    return { event, trend, outcome };
  }

  async researchRuns(query: {
    status?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResult<ResearchRun>> {
    const runs = await this.researchService.listRuns();
    return paginate(
      runs.filter((run) => !query.status || run.status === query.status),
      query.page,
      query.pageSize,
    );
  }

  async researchDetail(id: string): Promise<MonitorResearchDetail | null> {
    const run = await this.researchService.findRun(id);
    if (!run) {
      return null;
    }
    const results = await this.researchService.findResults(id);
    return { run, results };
  }

  async researchResults(
    id: string,
    query: {
      window?: number;
      patternId?: string;
      groupBy?: string;
      page?: number;
      pageSize?: number;
    },
  ): Promise<PaginatedResult<ResearchGroupResult>> {
    const rows = await this.researchService.findResults(id);
    return paginate(
      rows.filter(
        (row) =>
          (!query.window || row.window === query.window) &&
          (!query.patternId || row.patternId === query.patternId) &&
          (!query.groupBy || row.groupKey === query.groupBy),
      ),
      query.page,
      query.pageSize,
    );
  }

  async researchSamples(
    resultId: string,
    page?: number,
    pageSize?: number,
  ) {
    const result = await this.researchRepository.findResult(resultId);
    if (!result) {
      return null;
    }
    const [events, outcomes, etfs] = await Promise.all([
      this.patternRepository.list(),
      this.outcomeRepository.findAll(),
      prisma.etf.findMany({
        where: { inUniverse: true },
        select: { code: true, name: true },
      }),
    ]);
    const wanted = new Set(result.sampleEventIds);
    const eventMap = new Map(events.map((event) => [event.id, event]));
    const outcomeMap = new Map(
      outcomes.map((outcome) => [outcome.patternEventId, outcome]),
    );
    const etfMap = new Map(etfs.map((etf) => [etf.code, etf]));
    return paginate(
      result.sampleEventIds
        .map((id) => eventMap.get(id))
        .filter((event): event is PatternEvent => Boolean(event))
        .map((event) => ({
          event,
          etf: etfMap.get(event.code) ?? null,
          outcome: outcomeMap.get(event.id) ?? null,
        }))
        .filter((sample) => wanted.has(sample.event.id)),
      page,
      pageSize,
    );
  }

  async experiments(): Promise<PaginatedResult<ResearchExperiment>> {
    const rows = await this.researchRepository.listExperiments();
    return paginate(rows, 1, 100);
  }

  async experiment(id: string): Promise<MonitorExperimentDetail | null> {
    const experiment = await this.researchRepository.findExperiment(id);
    return experiment ? { experiment } : null;
  }

  async createExperiment(params: Parameters<ResearchExperimentService["create"]>[0]) {
    return this.experimentService.create(params);
  }

  async executeExperiment(id: string) {
    return this.experimentService.execute(id);
  }

  private async currentItems(): Promise<MonitorEtfItem[]> {
    const [etfs, trends, klines, patterns] = await Promise.all([
      this.etfRepository.findUniverse(),
      prisma.$queryRaw<LatestTrendRow[]>`
        SELECT code, date, period, direction, phase, "values" AS trendValues
        FROM (
          SELECT *,
            ROW_NUMBER() OVER (
              PARTITION BY code, period
              ORDER BY date DESC
            ) AS row_number
          FROM "TrendState"
        )
        WHERE row_number = 1
      `,
      prisma.$queryRaw<LatestKlineRow[]>`
        SELECT code, date, close
        FROM (
          SELECT code, date, close,
            ROW_NUMBER() OVER (
              PARTITION BY code
              ORDER BY date DESC
            ) AS row_number
          FROM "Kline"
        )
        WHERE row_number = 1
      `,
      this.patternRepository.list({ activeOnly: true }),
    ]);
    const trendMap = new Map(
      trends.map((trend) => [
        `${trend.code}:${trend.period}`,
        {
          code: trend.code,
          date: trend.date,
          period: trend.period as KlinePeriod,
          direction: trend.direction,
          phase: trend.phase,
          values: JSON.parse(trend.trendValues),
        } as TrendState,
      ]),
    );
    const klineMap = new Map(klines.map((row) => [row.code, row]));
    const patternMap = new Map<string, PatternEvent[]>();
    for (const pattern of patterns) {
      const values = patternMap.get(pattern.code);
      if (values) {
        values.push(pattern);
      } else {
        patternMap.set(pattern.code, [pattern]);
      }
    }

    return etfs.map((etf) => {
      const dailyTrend = trendMap.get(`${etf.code}:day`) ?? null;
      const weeklyTrend = trendMap.get(`${etf.code}:week`) ?? null;
      const monthlyTrend = trendMap.get(`${etf.code}:month`) ?? null;
      const latest = klineMap.get(etf.code);
      return {
        code: etf.code,
        name: etf.name,
        category: etf.category,
        scale: etf.scale,
        latestDate: latest?.date ?? "",
        latestClose: latest?.close ?? 0,
        dailyTrend,
        weeklyTrend,
        monthlyTrend,
        mainDirection: weeklyTrend?.direction ?? "insufficient",
        mainPhase: weeklyTrend?.phase ?? "insufficient",
        activePatterns: patternMap.get(etf.code) ?? [],
        resonance: resonanceOf(dailyTrend, weeklyTrend, monthlyTrend),
      };
    });
  }
}

export const monitorService = new MonitorService();
