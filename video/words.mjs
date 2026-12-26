// Word timings for the narration, from the app's own AssemblyAI client.
import { readFileSync, writeFileSync } from "node:fs";
import { transcribe } from "../server/transcribe.ts";
const key = readFileSync(".env.local", "utf8").match(/^ASSEMBLYAI_API_KEY=(.*)$/m)[1].trim();
const out = Object.fromEntries(await Promise.all([1,2,3,4,5,6,7,8,9,10].map(async (n) => {
  const b = readFileSync(`video/assets/n${n}.mp3`);
  const r = await transcribe(key, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  return ["n" + n, r.words.map((w) => [w.text, +(w.start / 1000).toFixed(2)])];
})));
writeFileSync("video/words.json", JSON.stringify(out));
for (const [k, w] of Object.entries(out)) console.log(k, w.map(([t, s]) => t + "@" + s).join(" "));
