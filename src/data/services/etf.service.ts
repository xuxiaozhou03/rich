import {
  ETF_BLACKLIST,
  ETF_CATEGORY_RULES,
  ETF_NAME_EXCLUSIONS,
  MIN_ETF_SCALE,
} from "../config/etf-rules.js";
import type {
  DataIssueInput,
  EtfCategory,
  EtfProcessingResult,
  EtfRecord,
  ProviderEtf,
} from "../types/index.js";
import { validateEtfFields } from "../validators/etf.validator.js";

export const classifyEtf = (indexName: string): EtfCategory => {
  const normalized = indexName.toLocaleLowerCase("zh-CN");
  const matched = ETF_CATEGORY_RULES.find((rule) =>
    rule.keywords.some((keyword) =>
      normalized.includes(keyword.toLocaleLowerCase("zh-CN")),
    ),
  );
  return matched?.category ?? "其他";
};

const byScaleDescendingThenCode = (left: EtfRecord, right: EtfRecord) => {
  if (left.scale !== right.scale) {
    return right.scale - left.scale;
  }
  return left.code.localeCompare(right.code);
};

export class EtfService {
  process(providerEtfs: ProviderEtf[]): EtfProcessingResult {
    const issues: DataIssueInput[] = [];
    const completeByCode = new Map<string, EtfRecord>();

    for (const providerEtf of providerEtfs) {
      // Missing tracking data is an ETF exclusion rule, not corrupt database data.
      if (
        !providerEtf.code ||
        !providerEtf.name ||
        !providerEtf.indexCode ||
        !providerEtf.indexName
      ) {
        continue;
      }

      const validated = validateEtfFields(providerEtf);
      if (!validated.value) {
        if (validated.issue) {
          issues.push(validated.issue);
        }
        continue;
      }

      const record: EtfRecord = {
        ...validated.value,
        category: classifyEtf(validated.value.indexName),
        inUniverse: false,
      };

      const existing = completeByCode.get(record.code);
      if (existing) {
        issues.push({
          code: record.code,
          date: null,
          type: "SOURCE_ERROR",
          severity: "ERROR",
          message: "ETF 列表中存在重复代码",
          details: `${existing.name} / ${record.name}`,
        });
        continue;
      }
      completeByCode.set(record.code, record);
    }

    const complete = [...completeByCode.values()].sort(byScaleDescendingThenCode);
    const candidates = complete
      .filter((etf) => etf.scale >= MIN_ETF_SCALE)
      .filter(
        (etf) =>
          !ETF_NAME_EXCLUSIONS.some((keyword) => etf.name.includes(keyword)),
      )
      .filter((etf) => !ETF_BLACKLIST.has(etf.code))
      .sort(byScaleDescendingThenCode);

    const seenIndexes = new Set<string>();
    const universe: EtfRecord[] = [];
    for (const etf of candidates) {
      if (seenIndexes.has(etf.indexCode)) {
        continue;
      }
      seenIndexes.add(etf.indexCode);
      universe.push({ ...etf, inUniverse: true });
    }
    universe.sort(byScaleDescendingThenCode);

    const universeByCode = new Map(universe.map((etf) => [etf.code, etf]));
    const etfs = complete.map((etf) => universeByCode.get(etf.code) ?? etf);

    return { etfs, universe, issues };
  }
}
