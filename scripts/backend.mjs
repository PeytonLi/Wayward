import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import assert from "node:assert/strict";
const db = new ConvexHttpClient(
  process.env.WAYWARD_BACKEND || "http://127.0.0.1:3210",
);
const key = crypto.randomUUID();
const entry = {
  key,
  id: crypto.randomUUID(),
  revision: {
    side: "East",
    transport: "Lift",
    sign: "Cancer Centre",
    closed: ["East"],
    alias: true,
  },
};
await Promise.all([1, 2].map(() => db.mutation(api.runs.append, entry)));
const rows = await db.query(api.runs.list, { key });
assert.equal(rows.length, 1);
assert.deepEqual(
  JSON.parse(rows[0].results).map((x) => x.rule),
  ["CLOSED", "CLOSED", "CLOSED"],
);
await db.mutation(api.runs.append, {
  key,
  id: crypto.randomUUID(),
  revision: { ...entry.revision, to: "cardiology", sign: "Cardiology" },
});
const [, cardiology] = await db.query(api.runs.list, { key });
assert.equal(JSON.parse(cardiology.results)[0].path.at(-1), "east");
assert.deepEqual(
  await db.query(api.runs.list, { key: crypto.randomUUID() }),
  [],
);
console.log("Convex isolation, execution and deduplication passed");
assert.equal(await db.query(api.reviews.list, {}), null);
await assert.rejects(
  db.mutation(api.reviews.decide, {
    revision: entry.revision,
    decision: "approved",
  }),
  process.env.WAYWARD_BACKEND
    ? /Reviewer permission required|Server Error/
    : /Reviewer permission required/,
);
console.log("Guest cannot access organization reviews");
await assert.rejects(
  db.action(api.speech.record, { audio: new ArrayBuffer(1) }),
  /Reviewer permission required|Server Error/,
);
