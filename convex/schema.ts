import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
const side = v.union(v.literal("East"), v.literal("West"));
export const revision = v.object({
  to: v.optional(
    v.union(
      v.literal("oncology"),
      v.literal("imaging"),
      v.literal("cardiology"),
      v.literal("outpatients"),
      v.literal("pharmacy"),
    ),
  ),
  side,
  transport: v.union(v.literal("Stairs"), v.literal("Lift")),
  alias: v.boolean(),
  closed: v.array(side),
  sign: v.string(),
});
export default defineSchema({
  speechUsage: defineTable({
    org: v.string(),
    last: v.number(),
    day: v.number(),
    count: v.number(),
  }).index("org", ["org"]),
  reviews: defineTable({
    org: v.string(),
    revision,
    decision: v.union(v.literal("flagged"), v.literal("approved")),
  }).index("org", ["org"]),
  runs: defineTable({
    key: v.string(),
    id: v.string(),
    revision,
    results: v.string(),
  })
    .index("workspace", ["key", "id"])
    .index("recent", ["key"]),
});
