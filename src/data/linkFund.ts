import {
  fetchCheeseApi,
  generateV4Timestamp,
} from "../helper/fetchCheeseApi.js";

export async function fetchLinkFund(code: string) {
  const timestamp = Date.now();
  const t = generateV4Timestamp(String(timestamp));

  const encodedCode = encodeURIComponent(code.replace(".", ""));
  const result = await fetchCheeseApi<{
    etfs: Array<{
      similar: number;
      code: string;
    }>;
  }>({
    url: `https://stock.cheesefortune.com/api/v4/etf/linkFund/${code.replace(".", "")}?t=${t}`,
    Referer: `https://stock.cheesefortune.com/security/etf/${encodedCode}?blank=true`,
    timestamp,
  });
  const linkedEtfs = result.etfs?.map((item) => ({
    source: code,
    target: item.code,
    similar: item.similar,
  }));
  return linkedEtfs || [];
}
