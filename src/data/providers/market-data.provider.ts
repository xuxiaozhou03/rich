import type { DailyKline, ProviderEtf } from "../types/index.js";
import type { DataIssueType } from "../types/index.js";

export interface DailyKlineRequest {
  code: string;
  begin: string;
  count: number;
}

export interface MarketDataProvider {
  getEtfList(): Promise<ProviderEtf[]>;
  getDailyKlines(request: DailyKlineRequest): Promise<DailyKline[]>;
  getCompleteDailyKlines(code: string): Promise<DailyKline[]>;
  getProviderName(): string;
}

export class MarketDataProviderError extends Error {
  readonly issueType: DataIssueType;
  readonly code: string | null;
  readonly details?: string;

  constructor(
    message: string,
    options: {
      issueType?: DataIssueType;
      code?: string | null;
      details?: string;
      cause?: unknown;
    } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "MarketDataProviderError";
    this.issueType = options.issueType ?? "SOURCE_ERROR";
    this.code = options.code ?? null;
    this.details = options.details;
  }
}
