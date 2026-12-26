import { mutation, query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { place, why } from "./schema";
import { stops } from "../src/domain";
// Printed codes carry this one-way name, never the guest key that can read the reports.
async function boardOf(key: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return [...new Uint8Array(hash).slice(0, 16)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export const list = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    if (!/^[0-9a-f-]{36}$/.test(key)) throw Error("Invalid session");
    const board = await boardOf(key);
    const rows = await ctx.db
      .query("reports")
      .withIndex("board", (q) => q.eq("board", board))
      .take(200);
    return { board, rows: rows.map(({ at, to, why }) => ({ at, to, why })) };
  },
});
export const send = mutation({
  args: { board: v.string(), at: v.string(), to: place, why },
  handler: async (ctx, args) => {
    if (!/^[0-9a-f]{32}$/.test(args.board) || !stops.some((s) => s === args.at))
      throw Error("Unknown code");
    const rows = await ctx.db
      .query("reports")
      .withIndex("board", (q) => q.eq("board", args.board))
      .take(200);
    if (rows.length === 200) throw Error("Too many reports");
    const row = await ctx.db.insert("reports", args);
    await ctx.scheduler.runAfter(7 * 86400000, internal.reports.remove, {
      row,
    });
  },
});
export const remove = internalMutation({
  args: { row: v.id("reports") },
  handler: async (ctx, { row }) => {
    await ctx.db.delete("reports", row);
  },
});
