import { action, internalMutation, env } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { transcribe } from "../server/transcribe";
export const reserve = internalMutation({
  args: { org: v.string() },
  handler: async (ctx, { org }) => {
    const now = Date.now(),
      day = Math.floor(now / 86400000);
    const row = await ctx.db
      .query("speechUsage")
      .withIndex("org", (q) => q.eq("org", org))
      .unique();
    const count = row?.day === day ? row.count : 0;
    if (count >= 20 || (row && now - row.last < 60000))
      throw Error("Transcription limit reached");
    const next = { org, last: now, day, count: count + 1 };
    if (row) await ctx.db.replace("speechUsage", row._id, next);
    else await ctx.db.insert("speechUsage", next);
  },
});
export const record = action({
  args: { audio: v.bytes() },
  handler: async (
    ctx,
    { audio },
  ): Promise<{ text: string; words: { text: string; start: number }[] }> => {
    const user = await ctx.auth.getUserIdentity();
    if (
      !user ||
      typeof user.org_id !== "string" ||
      !user.org_id ||
      !["admin", "reviewer"].includes(String(user.role))
    )
      throw Error("Reviewer permission required");
    if (
      !env.ASSEMBLYAI_API_KEY ||
      !audio.byteLength ||
      audio.byteLength > 800000
    )
      throw Error("Audio unavailable");
    await ctx.runMutation(internal.speech.reserve, { org: user.org_id });
    return transcribe(env.ASSEMBLYAI_API_KEY, audio);
  },
});
