import { Hono } from "hono";
import { EtfRepository } from "./repositories/etf.repository.js";
import { KlineRepository } from "./repositories/kline.repository.js";
import { DataSyncRunRepository } from "./repositories/data-sync-run.repository.js";
import { DataIssueRepository } from "./repositories/data-issue.repository.js";
import { TrendRepository } from "../patterns/repositories/trend.repository.js";
import { PatternRepository } from "../patterns/repositories/pattern.repository.js";
import { OutcomeRepository } from "../outcomes/repositories/outcome.repository.js";

const emptyToUndefined = (value: string | undefined): string | undefined =>
  value && value.trim() !== "" ? value.trim() : undefined;

export const createApp = () => {
  const app = new Hono();
  const etfRepository = new EtfRepository();
  const klineRepository = new KlineRepository();
  const runRepository = new DataSyncRunRepository();
  const issueRepository = new DataIssueRepository();
  const trendRepository = new TrendRepository();
  const patternRepository = new PatternRepository();
  const outcomeRepository = new OutcomeRepository();

  app.get("/api/etfs", async (context) => {
    const category = emptyToUndefined(context.req.query("category"));
    const etfs = await etfRepository.findUniverse();
    const filtered = category
      ? etfs.filter((etf) => etf.category === category)
      : etfs;
    return context.json({ data: filtered });
  });

  app.get("/api/etfs/:code", async (context) => {
    const etf = await etfRepository.findUniverseByCode(
      context.req.param("code"),
    );
    if (!etf) {
      return context.json({ error: "ETF 不存在或不在研究池中" }, 404);
    }
    return context.json({ data: etf });
  });

  app.get("/api/etfs/:code/klines", async (context) => {
    const code = context.req.param("code");
    const etf = await etfRepository.findUniverseByCode(code);
    if (!etf) {
      return context.json({ error: "ETF 不存在或不在研究池中" }, 404);
    }

    const startDate = emptyToUndefined(context.req.query("startDate"));
    const endDate = emptyToUndefined(context.req.query("endDate"));
    const klines = await klineRepository.findByCode(
      code,
      startDate,
      endDate,
    );
    return context.json({ data: klines });
  });

  app.get("/api/data/sync/runs", async (context) => {
    const runs = await runRepository.list();
    return context.json({ data: runs });
  });

  app.get("/api/data/sync/runs/:id", async (context) => {
    const run = await runRepository.findById(context.req.param("id"));
    if (!run) {
      return context.json({ error: "采集任务不存在" }, 404);
    }
    return context.json({ data: run });
  });

  app.get("/api/data/issues", async (context) => {
    const issues = await issueRepository.list({
      code: emptyToUndefined(context.req.query("code")),
      type: emptyToUndefined(context.req.query("type")),
      syncRunId: emptyToUndefined(context.req.query("syncRunId")),
    });
    return context.json({ data: issues });
  });

  app.get("/api/patterns/trends/:code", async (context) => {
    const code = context.req.param("code");
    if (context.req.query("latest") === "true") {
      const trend = await trendRepository.findLatest(code);
      return trend
        ? context.json({ data: trend })
        : context.json({ error: "趋势状态不存在" }, 404);
    }
    return context.json({ data: await trendRepository.findByCode(code) });
  });

  app.get("/api/patterns/events", async (context) => {
    const events = await patternRepository.list({
      code: emptyToUndefined(context.req.query("code")),
      activeOnly: context.req.query("active") === "true",
    });
    return context.json({ data: events });
  });

  app.get("/api/outcomes/:patternEventId", async (context) => {
    const outcome = await outcomeRepository.findByEventId(
      context.req.param("patternEventId"),
    );
    return outcome
      ? context.json({ data: outcome })
      : context.json({ error: "Outcome 不存在" }, 404);
  });

  app.get("/api/outcomes", async (context) => {
    const code = emptyToUndefined(context.req.query("code"));
    const patternId = emptyToUndefined(
      context.req.query("patternId"),
    );
    if (code) {
      return context.json({ data: await outcomeRepository.findByCode(code) });
    }
    if (patternId) {
      return context.json({
        data: await outcomeRepository.findByPattern(patternId),
      });
    }
    return context.json(
      { error: "请提供 code 或 patternId 查询参数" },
      400,
    );
  });

  app.get("/health", (context) => context.json({ status: "ok" }));

  app.notFound((context) => context.json({ error: "接口不存在" }, 404));
  app.onError((error, context) => {
    console.error(error);
    return context.json({ error: "服务内部错误" }, 500);
  });

  return app;
};
