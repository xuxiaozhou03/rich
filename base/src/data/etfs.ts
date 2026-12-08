import { getEtfCategory } from "./getEtfCategory.js";

interface OriginalEtf {
  securityName: string;
  securityCode: string;
  scale: number | null;
  trackingIndex: string | null;
  trackIndex: string | null;
  premiumRate: string | number | null;
  amount: string;
}
export interface Etf {
  code: string;
  name: string;
  scale: number;
  indexCode: string;
  indexName: string;
  premiumRate: number | undefined;
  category: string;
}

export async function fetchEtfs(): Promise<Etf[]> {
  const ret = await fetch(
    "https://hongsehuojian.com/fundex-quote/allPage/findListByEtf?classA=&classB=&orderBy=l.scale&order=desc&searchValue=&isSelected=&pageNo=1&pageSize=2000&position=",
    {
      headers: {
        accept: "application/json, text/plain, */*",
        "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
        "cache-control": "no-cache",
        pragma: "no-cache",
        pro: "RedRocket-PC",
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
      },
      method: "GET",
    },
  );
  const res = (await ret.json()) as {
    data: { data: OriginalEtf[] };
  };

  if (res.data.data.length === 0) {
    throw new Error("数据为空");
  }

  const indexs: string[] = [];
  return res.data.data
    .map<Etf>((cur) => ({
      code: cur.securityCode,
      name: cur.securityName,
      scale: cur.scale ?? 0,
      indexCode: cur.trackIndex!,
      indexName: cur.trackingIndex!,
      premiumRate: cur.premiumRate
        ? parseFloat(cur.premiumRate + "")
        : undefined,
      category: cur.trackingIndex
        ? (getEtfCategory(cur.trackingIndex) ?? "其他")
        : "其他",
    }))
    .sort((a, b) => (a.scale > b.scale ? -1 : 1))
    .filter((etf) => {
      if (
        ["短融", "债"].find((item) => etf.name.includes(item)) ||
        etf.scale < 350000000 ||
        !etf.indexCode ||
        !etf.indexName ||
        !etf.code ||
        [
          "560170.SH",
          "512090.SH",
          "159623.SZ",
          "512950.SH",
          "510810.SH",
          "515900.SH",
        ].includes(etf.code)
      ) {
        return false;
      }

      if (indexs.includes(etf.indexCode)) {
        return false;
      }
      indexs.push(etf.indexCode);
      return true;
    });
}
