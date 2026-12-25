import fs from "node:fs";
import { transcribe } from "../server/transcribe.ts";
const clips = [1, 2, 3, 4].map((i) =>
  fs.readFileSync("public/sample" + i + ".wav"),
);
const start = clips[0].indexOf("data") + 8;
const a = Buffer.concat([
  clips[0],
  ...clips.slice(1).map((c) => c.subarray(c.indexOf("data") + 8)),
]);
a.writeUInt32LE(a.length - 8, 4);
a.writeUInt32LE(a.length - start, start - 4);
fs.writeFileSync("public/reception.wav", a);
const data = await transcribe(
  process.env.ASSEMBLYAI_API_KEY,
  new Uint8Array(a).buffer,
);
console.log(data.text);
fs.writeFileSync("src/sample.json", JSON.stringify(data));
