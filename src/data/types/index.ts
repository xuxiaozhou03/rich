export const ETF_CATEGORIES = [
  "农业",
  "互联网",
  "军工",
  "通信",
  "传媒游戏",
  "电子",
  "电力",
  "黄金",
  "半导体",
  "AI",
  "科技",
  "美股",
  "消费",
  "金融",
  "地产",
  "海外",
  "双创",
  "中小盘",
  "大盘",
  "港股",
  "制造",
  "红利",
  "医",
  "新能源",
  "能源",
  "价值",
  "其他",
] as const;

export type EtfCategory = (typeof ETF_CATEGORIES)[number];

export interface ProviderEtf {
  code: string | null;
  name: string | null;
  indexCode: string | null;
  indexName: string | null;
  scale: number | null;
  premiumRate: number | null;
}

export interface EtfRecord {
  code: string;
  name: string;
  indexCode: string;
  indexName: string;
  category: EtfCategory;
  scale: number;
  premiumRate: number | null;
  inUniverse: boolean;
}

export interface DailyKline {
  code: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number | null;
}

export interface StoredKline extends DailyKline {
  source: string;
  fetchedAt: Date;
}

export const DATA_ISSUE_TYPES = [
  "INVALID_DATE",
  "INVALID_PRICE",
  "INVALID_VOLUME",
  "INVALID_AMOUNT",
  "INVALID_OHLC",
  "DUPLICATE_KLINE",
  "EMPTY_RESPONSE",
  "SOURCE_ERROR",
] as const;

export type DataIssueType = (typeof DATA_ISSUE_TYPES)[number];

export interface DataIssueInput {
  code: string | null;
  date: string | null;
  type: DataIssueType;
  severity: "ERROR" | "WARNING";
  message: string;
  details?: string | null;
}

export interface EtfProcessingResult {
  etfs: EtfRecord[];
  universe: EtfRecord[];
  issues: DataIssueInput[];
}

export interface KlineFetchResult {
  code: string;
  klines: StoredKline[];
  issues: DataIssueInput[];
}

export interface FullSyncResult {
  runId: string;
  totalCount: number;
  successCount: number;
  failureCount: number;
  klineCount: number;
  startedAt: Date;
  finishedAt: Date;
}
