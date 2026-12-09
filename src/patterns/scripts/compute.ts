import { prisma } from "../../data/prisma.js";
import type { FeatureKline } from "../../features/index.js";
import { PatternAnalysisService } from "../services/pattern-analysis.service.js";

const argument = (name: string): string | undefined => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
};

const main = async () => {
  const requestedCode = argument("--code");
  const asOfDate = argument("--date");
  const etfs = await prisma.etf.findMany({
    where: {
      inUniverse: true,
      ...(requestedCode ? { code: requestedCode } : {}),
    },
    orderBy: [{ scale: "desc" }, { code: "asc" }],
  });
  if (etfs.length === 0) {
    throw new Error("没有可分析的研究池 ETF");
  }

  const service = new PatternAnalysisService();
  let totalEvents = 0;
  for (const [index, etf] of etfs.entries()) {
    const rows = await prisma.kline.findMany({
      where: { code: etf.code },
      orderBy: { date: "asc" },
      select: {
        date: true,
        open: true,
        high: true,
        low: true,
        close: true,
        volume: true,
        amount: true,
      },
    });
    const result = await service.analyze({
      code: etf.code,
      dailyKlines: rows as FeatureKline[],
      asOfDate,
    });
    totalEvents += result.patternEvents.length;
    console.log(
      `[${index + 1}/${etfs.length}] ${etf.code} ${result.asOfDate}：` +
        `${result.trendStates.length} 个周趋势，` +
        `${result.patternEvents.length} 个形态事件`,
    );
  }

  console.log(
    `Pattern Engine 完成：${etfs.length} 只 ETF，${totalEvents} 个形态事件`,
  );
};

main()
  .catch((error: unknown) => {
    console.error("Pattern Engine 执行失败:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
