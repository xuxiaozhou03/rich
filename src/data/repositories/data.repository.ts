import type { EtfRecord, StoredKline } from "../types/index.js";
import { prisma } from "../prisma.js";

const KLINE_CHUNK_SIZE = 250;

export class DataRepository {
  async replaceAll(etfs: EtfRecord[], klines: StoredKline[]) {
    return prisma.$transaction(
      async (transaction) => {
        await transaction.kline.deleteMany();
        await transaction.etf.deleteMany();

        if (etfs.length > 0) {
          await transaction.etf.createMany({
            data: etfs.map((etf) => ({
              code: etf.code,
              name: etf.name,
              indexCode: etf.indexCode,
              indexName: etf.indexName,
              category: etf.category,
              scale: etf.scale,
              premiumRate: etf.premiumRate,
              inUniverse: etf.inUniverse,
            })),
          });
        }

        for (
          let offset = 0;
          offset < klines.length;
          offset += KLINE_CHUNK_SIZE
        ) {
          await transaction.kline.createMany({
            data: klines
              .slice(offset, offset + KLINE_CHUNK_SIZE)
              .map((kline) => ({
                code: kline.code,
                date: kline.date,
                open: kline.open,
                high: kline.high,
                low: kline.low,
                close: kline.close,
                volume: kline.volume,
                amount: kline.amount,
                source: kline.source,
                fetchedAt: kline.fetchedAt,
              })),
          });
        }

        return { etfCount: etfs.length, klineCount: klines.length };
      },
      {
        maxWait: 10_000,
        timeout: 900_000,
      },
    );
  }
}
