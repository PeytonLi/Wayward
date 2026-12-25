import { defineApp } from "convex/server";
import { v } from "convex/values";
import staticHosting from "@convex-dev/static-hosting/convex.config";
const app = defineApp({
  // The built studio owns "/". Any future convex/http.ts routes live under /api.
  httpPrefix: "/api",
  env: { ASSEMBLYAI_API_KEY: v.optional(v.string()) },
});
app.use(staticHosting, { httpPrefix: "/" });
export default app;
