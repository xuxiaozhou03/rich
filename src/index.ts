import { fetchEtfs } from "./data/etfs.js";
import { fetchKline } from "./data/klines.js";
import { fetchIndexValuation } from "./data/valuation.js";
import { saveToFile } from "./helper/file.js";

const main = async () => {
  const etfs = await fetchEtfs();
  await saveToFile("./etfs.json", etfs);

  const klines = await fetchKline(etfs[0].code);
  await saveToFile(`${etfs[0].code}-kline.json`, klines);

  const pe = await fetchIndexValuation(etfs[0].indexCode, "PE");
  await saveToFile(`${etfs[0].indexCode}-pe.json`, pe);
};

main().finally(() => {
  console.log("done");
});
