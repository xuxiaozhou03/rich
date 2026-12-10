import { serve } from "@hono/node-server";
import { pathToFileURL } from "node:url";
import { createApp } from "./data/api.js";

const app = createApp();
const port = Number(process.env.PORT ?? 3123);

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  serve(
    {
      fetch: app.fetch,
      port,
    },
    (info) => {
      console.log(
        `ETF Trend Monitor listening on http://localhost:${info.port}`,
      );
    },
  );
}

export { app };
