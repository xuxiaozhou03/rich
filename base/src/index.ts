import { fetchEtfs } from "./data/etfs.js";
import { fetchKline } from "./data/klines.js";
import { fetchIndexValuation } from "./data/valuation.js";
// import { fetchLinkFund } from "./data/linkFund.js";
import { saveToFile } from "./helper/file.js";

const main = async () => {
  const etfs = await fetchEtfs();
  await saveToFile("./etfs.json", etfs);

  //   const etfCodes = etfs.map((etf) => etf.code);
  //   const result = await Promise.all(etfCodes.map((code) => fetchLinkFund(code)));
  //   const linkedEtfs = result
  //     .flat()
  //     .filter((item) => etfCodes.includes(item.target));

  //   await saveToFile(`./linked-etfs.json`, linkedEtfs);

  //   const klines = await fetchKline(etfs[0].code);
  //   await saveToFile("./klines.json", klines);

  const pe = await fetchIndexValuation(etfs[0].indexCode, "PE");
  await saveToFile(`${etfs[0].code}-pe.json`, pe);
};

main().finally(() => {
  console.log("done");
});
