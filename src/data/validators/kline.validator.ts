import type { DailyKline, DataIssueInput } from "../types/index.js";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const currentShanghaiDate = (): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
};

const isValidTradingDate = (value: string): boolean => {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const issue = (
  code: string,
  date: string | null,
  type: DataIssueInput["type"],
  message: string,
  details?: string,
): DataIssueInput => ({
  code,
  date,
  type,
  severity: "ERROR",
  message,
  details,
});

export const validateKline = (
  code: string,
  rows: DailyKline[],
  today = currentShanghaiDate(),
): DataIssueInput[] => {
  const issues: DataIssueInput[] = [];
  const seenDates = new Set<string>();

  for (const row of rows) {
    const date = row.date || null;
    if (!isValidTradingDate(row.date) || row.date > today) {
      issues.push(
        issue(
          code,
          date,
          "INVALID_DATE",
          "K 线交易日期无效",
          `date=${row.date}, today=${today}`,
        ),
      );
    }

    if (date && seenDates.has(date)) {
      issues.push(
        issue(code, date, "DUPLICATE_KLINE", "同一 ETF 日期存在重复 K 线"),
      );
    }
    if (date) {
      seenDates.add(date);
    }

    const prices = [row.open, row.high, row.low, row.close];
    const pricesValid =
      prices.every((value) => Number.isFinite(value)) &&
      prices.every((value) => value > 0);
    if (!pricesValid) {
      issues.push(
        issue(
          code,
          date,
          "INVALID_PRICE",
          "K 线 OHLC 必须为有限正数",
          JSON.stringify({
            open: row.open,
            high: row.high,
            low: row.low,
            close: row.close,
          }),
        ),
      );
    }

    if (!Number.isFinite(row.volume) || row.volume < 0) {
      issues.push(
        issue(
          code,
          date,
          "INVALID_VOLUME",
          "K 线成交量必须为有限非负数",
          `volume=${String(row.volume)}`,
        ),
      );
    }

    if (
      row.amount !== null &&
      (!Number.isFinite(row.amount) || row.amount < 0)
    ) {
      issues.push(
        issue(
          code,
          date,
          "INVALID_AMOUNT",
          "K 线成交额必须为有限非负数",
          `amount=${String(row.amount)}`,
        ),
      );
    }

    if (
      pricesValid &&
      (row.high < row.open ||
        row.high < row.close ||
        row.low > row.open ||
        row.low > row.close ||
        row.high < row.low)
    ) {
      issues.push(
        issue(
          code,
          date,
          "INVALID_OHLC",
          "K 线 OHLC 关系不成立",
          JSON.stringify({
            open: row.open,
            high: row.high,
            low: row.low,
            close: row.close,
          }),
        ),
      );
    }
  }

  if (rows.length === 0) {
    issues.push(issue(code, null, "EMPTY_RESPONSE", "ETF 历史 K 线为空"));
  }

  return issues;
};
