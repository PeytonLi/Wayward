// Asks Hedra to make Margaret speak her recorded line, and swaps the clip into the app.
// Needs HEDRA_API_KEY and a funded API wallet (about $0.52 a take).
// Usage: node video/hedra.mjs [job id, to pick up a job that is still running]
import { readFileSync, writeFileSync } from "node:fs";
const key = process.env.HEDRA_API_KEY;
if (!key) throw Error("Set HEDRA_API_KEY first");
const api = "https://api.hedra.com/v3";
async function call(path, options) {
  const res = await fetch(api + path, {
    ...options,
    headers: { Authorization: "Key " + key, ...options?.headers },
    signal: AbortSignal.timeout(60000),
  });
  const body = await res.json();
  if (!res.ok) throw Error(res.status + " " + JSON.stringify(body));
  return body;
}
async function upload(path, type) {
  const form = new FormData();
  form.set(
    "file",
    new Blob([readFileSync(path)], { type }),
    path.split("/").pop(),
  );
  const { url } = await call("/files", { method: "POST", body: form });
  return { source: "url", url };
}
async function submit() {
  const [start_image, audio] = await Promise.all([
    upload("video/assets/margaret.png", "image/png"),
    upload("public/voice/margaret-oncology.mp3", "audio/mpeg"),
  ]);
  const { job_id } = await call("/models/hedra-avatar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: {
        prompt:
          "A worried older woman on her first visit to a hospital speaks to the camera. Small, natural head movements. She looks up at a sign, then back.",
        aspect_ratio: "16:9",
        resolution: "1080p",
        start_image,
        audio,
      },
    }),
  });
  return job_id;
}
const id = process.argv[2] ?? (await submit());
console.log("Job", id);
const end = Date.now() + 600000;
let job;
do {
  if (Date.now() > end)
    throw Error("Still running. Pass the job id to resume.");
  await new Promise((r) => setTimeout(r, 5000));
  job = await call("/jobs/" + id);
} while (job.status !== "COMPLETED" && job.status !== "FAILED");
const output = job.outputs?.[0];
if (!output?.url) throw Error(JSON.stringify(job.error ?? output?.error));
// The storage host never sees the key.
const clip = await fetch(output.url);
if (!clip.ok) throw Error("Download failed: " + clip.status);
writeFileSync(
  "public/voice/margaret-oncology.mp4",
  Buffer.from(await clip.arrayBuffer()),
);
console.log("Saved. Run npm run deploy, then re-render the video.");
