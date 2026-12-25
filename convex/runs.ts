import { mutation, query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { revision } from "./schema";
import { run } from "../src/domain";
function check(key: string) {
  if (!/^[0-9a-f-]{36}$/.test(key)) throw Error("Invalid session");
}
export const list = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    check(key);
    const rows = await ctx.db
      .query("runs")
      .withIndex("recent", (q) => q.eq("key", key))
      .order("desc")
      .take(40);
    return rows.reverse().map(({ id, revision, results, _creationTime }) => ({
      id,
      revision,
      results,
      expires: _creationTime + 86400000,
    }));
  },
});
export const remove = internalMutation({
  args: { row: v.id("runs") },
  handler: async (ctx, { row }) => {
    await ctx.db.delete("runs", row);
  },
});
export const append = mutation({
  args: { key: v.string(), id: v.string(), revision },
  handler: async (ctx, args) => {
    check(args.key);
    check(args.id);
    if (args.revision.sign.length > 70 || args.revision.closed.length > 2)
      throw Error("Invalid revision");
    const existing = await ctx.db
      .query("runs")
      .withIndex("workspace", (q) => q.eq("key", args.key).eq("id", args.id))
      .first();
    if (existing) return;
    const row = await ctx.db.insert("runs", {
      ...args,
      results: JSON.stringify(run(args.revision)),
    });
    await ctx.scheduler.runAfter(86400000, internal.runs.remove, { row });
  },
});
