import { prisma } from "../prisma.js";
import { HongsehuojianProvider } from "../providers/hongsehuojian.provider.js";
import { SyncService } from "../services/sync.service.js";

const main = async () => {
  const provider = new HongsehuojianProvider();
  const service = new SyncService(provider);

  console.log("开始 ETF 全量数据采集...");
  const result = await service.runFullSync();
  console.log(
    [
      `全量采集完成 (${result.runId})`,
      `ETF: ${result.successCount}/${result.totalCount}`,
      `日 K: ${result.klineCount}`,
      `耗时: ${((result.finishedAt.getTime() - result.startedAt.getTime()) / 1000).toFixed(1)}s`,
    ].join("\n"),
  );
};

main()
  .catch((error: unknown) => {
    console.error("全量采集失败:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
