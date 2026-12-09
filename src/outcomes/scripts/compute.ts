import { prisma } from "../../data/prisma.js";
import { PatternRepository } from "../../patterns/index.js";
import { OutcomeBatchService } from "../services/outcome-batch.service.js";
import type { OutcomeKline } from "../types/index.js";

const main = async () => {
  const patternRepository = new PatternRepository();
  const events = await patternRepository.list();
  if (events.length === 0) {
    throw new Error("没有可计算 Outcome 的形态事件");
  }

  const codes = [...new Set(events.map((event) => event.code))];
  const klines = await prisma.kline.findMany({
    where: { code: { in: codes } },
    orderBy: [{ code: "asc" }, { date: "asc" }],
    select: {
      code: true,
      date: true,
      open: true,
      high: true,
      low: true,
      close: true,
      volume: true,
    },
  });
  const byCode = new Map<string, OutcomeKline[]>();
  for (const kline of klines) {
    const value = {
      date: kline.date,
      open: kline.open,
      high: kline.high,
      low: kline.low,
      close: kline.close,
      volume: kline.volume,
    };
    const rows = byCode.get(kline.code);
    if (rows) {
      rows.push(value);
    } else {
      byCode.set(kline.code, [value]);
    }
  }

  const service = new OutcomeBatchService();
  const outcomes = await service.calculateByEvents({
    events,
    dailyKlinesByCode: byCode,
  });
  console.log(
    `Outcome Engine 完成：${outcomes.length} 个 Outcome，` +
      `${service.failures.length} 个失败`,
  );
  if (service.failures.length > 0) {
    console.error("失败明细:", service.failures.slice(0, 20));
    process.exitCode = 1;
  }
};

main()
  .catch((error: unknown) => {
    console.error("Outcome Engine 执行失败:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
