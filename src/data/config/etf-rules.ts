import type { EtfCategory } from "../types/index.js";

export interface EtfCategoryRule {
  category: Exclude<EtfCategory, "其他">;
  keywords: readonly string[];
}

/**
 * Order is part of the business contract. The first matching category wins.
 */
export const ETF_CATEGORY_RULES: readonly EtfCategoryRule[] = [
  { category: "农业", keywords: ["农业", "豆粕", "畜牧", "粮食"] },
  {
    category: "互联网",
    keywords: [
      "互联网",
      "港股通科技",
      "港股通中国科技",
      "港股通信息",
      "恒生科技",
      "港股科技",
    ],
  },
  { category: "军工", keywords: ["军工", "国防", "航天", "航空", "卫星"] },
  { category: "通信", keywords: ["通信"] },
  { category: "传媒游戏", keywords: ["传媒", "游戏", "影视"] },
  { category: "电子", keywords: ["电子"] },
  { category: "电力", keywords: ["电力", "电网", "基建"] },
  { category: "黄金", keywords: ["黄金", "上海金"] },
  {
    category: "半导体",
    keywords: ["半导体", "芯片", "集成电路", "科创材料", "半导"],
  },
  {
    category: "AI",
    keywords: ["AI", "算力", "云计算", "大数据", "人工智能", "人工智"],
  },
  {
    category: "科技",
    keywords: ["软件", "计算机", "全指信息", "科技龙头", "科技50", "中证数据"],
  },
  {
    category: "美股",
    keywords: [
      "纳斯达克",
      "nasdaq",
      "标普500",
      "标普生物",
      "标普石油",
      "美国50",
      "道琼斯",
    ],
  },
  { category: "消费", keywords: ["消费", "食品", "酒", "家用电器", "旅游"] },
  { category: "金融", keywords: ["非银", "证券", "银行", "金融"] },
  { category: "地产", keywords: ["地产", "建筑"] },
  {
    category: "海外",
    keywords: ["亚太", "德国", "东证", "日经", "巴西", "沙特", "法国"],
  },
  {
    category: "双创",
    keywords: [
      "创业大盘",
      "创成长",
      "创业成长",
      "科创100",
      "创业板50",
      "创业板指",
      "创业200",
      "科创创业50",
      "科创50",
      "科创200",
      "科创综指",
    ],
  },
  {
    category: "中小盘",
    keywords: ["国证2000", "中证2000", "中证1000", "中证800", "中证500"],
  },
  {
    category: "大盘",
    keywords: [
      "中证A500",
      "上证50",
      "沪深300",
      "300成长",
      "成长100",
      "深证100",
      "中国A50",
      "中证A50",
      "深证成指",
      "上证180",
      "上证指数",
    ],
  },
  { category: "港股", keywords: ["恒生指数", "国企指数", "港股通50"] },
  {
    category: "制造",
    keywords: ["机床", "机器人", "CNIROBOT", "机械", "船舶"],
  },
  { category: "红利", keywords: ["红利", "高股息", "高息"] },
  { category: "医", keywords: ["医", "药", "生物", "生科"] },
  {
    category: "新能源",
    keywords: ["新能", "电池", "CNIESBI", "光伏", "低碳", "智汽车"],
  },
  {
    category: "能源",
    keywords: [
      "有色",
      "稀有金属",
      "稀土",
      "煤炭",
      "石油",
      "油气",
      "天然气",
      "石化",
      "化工",
      "能源",
      "钢铁",
      "建材",
      "工业金属",
      "矿业",
      "资源",
      "上证商品",
      "能化",
      "稀金属",
    ],
  },
  {
    category: "价值",
    keywords: ["自由现金流", "现金流", "价值", "质量", "质量价值", "价值质量"],
  },
] as const;

export const MIN_ETF_SCALE = 350_000_000;

export const ETF_NAME_EXCLUSIONS = ["短融", "债"] as const;

export const ETF_BLACKLIST = new Set([
  "560170.SH",
  "512090.SH",
  "159623.SZ",
  "512950.SH",
  "510810.SH",
  "515900.SH",
]);
