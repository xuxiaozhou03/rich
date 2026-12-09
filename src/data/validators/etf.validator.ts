import type { DataIssueInput, ProviderEtf } from "../types/index.js";

export interface ValidatedEtfFields {
  code: string;
  name: string;
  indexCode: string;
  indexName: string;
  scale: number;
  premiumRate: number | null;
}

export const validateEtfFields = (
  etf: ProviderEtf,
): { value?: ValidatedEtfFields; issue?: DataIssueInput } => {
  const { code, name, indexCode, indexName, scale, premiumRate } = etf;
  if (!code || !name || !indexCode || !indexName) {
    return {
      issue: {
        code,
        date: null,
        type: "SOURCE_ERROR",
        severity: "ERROR",
        message: "ETF 基础字段缺失",
        details: "code、name、indexCode、indexName 均为必填字段",
      },
    };
  }

  if (scale === null || !Number.isFinite(scale) || scale < 0) {
    return {
      issue: {
        code,
        date: null,
        type: "SOURCE_ERROR",
        severity: "ERROR",
        message: "ETF 规模无效",
        details: `scale=${String(scale)}`,
      },
    };
  }

  if (
    premiumRate !== null &&
    !Number.isFinite(premiumRate)
  ) {
    return {
      issue: {
        code,
        date: null,
        type: "SOURCE_ERROR",
        severity: "ERROR",
        message: "ETF 溢价率无效",
        details: `premiumRate=${String(premiumRate)}`,
      },
    };
  }

  return {
    value: {
      code,
      name,
      indexCode,
      indexName,
      scale,
      premiumRate,
    },
  };
};
