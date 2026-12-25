import { transcribe } from "./server/transcribe.ts";
import {
  defineConfig,
  loadEnv,
  type PreviewServer,
  type ViteDevServer,
} from "vite";
export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd(), "ASSEMBLYAI_").ASSEMBLYAI_API_KEY;
  let next = 0;
  function speech(server: ViteDevServer | PreviewServer) {
    server.middlewares.use("/speech", async (req, res) => {
      const send = (code: number, data: unknown) => {
        res.writeHead(code, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (!key)
        return send(
          503,
          "Set ASSEMBLYAI_API_KEY in .env.local and restart the local server.",
        );
      if (
        req.method !== "POST" ||
        req.headers.origin !== "http://" + req.headers.host ||
        !/^localhost:|^127\.0\.0\.1:/.test(req.headers.host || "") ||
        req.headers["x-wayward"] !== "speech"
      )
        return send(403, "Local use only");
      if (Date.now() < next)
        return send(429, "Please wait a minute between recordings.");
      const size = Number(req.headers["content-length"]);
      if (
        !size ||
        size > 3000000 ||
        !req.headers["content-type"]?.startsWith("audio/")
      )
        return send(400, "Use a short audio recording.");
      next = Date.now() + 60000;
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        return send(
          200,
          await transcribe(key, new Uint8Array(Buffer.concat(chunks)).buffer),
        );
      } catch {
        return send(
          502,
          "Transcription unavailable. Use the sample or type directions.",
        );
      }
    });
  }
  return {
    plugins: [
      {
        name: "local-speech",
        configureServer: speech,
        configurePreviewServer: speech,
      },
    ],
  };
});
