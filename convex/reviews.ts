import { query, mutation, type QueryCtx } from "./_generated/server";
import { revision } from "./schema";
import { v } from "convex/values";
async function reviewer(ctx: Pick<QueryCtx, "auth">) {
  const user = await ctx.auth.getUserIdentity();
  if (!user || typeof user.org_id !== "string" || !user.org_id) return null;
  return {
    org: user.org_id,
    write: user.role === "admin" || user.role === "reviewer",
  };
}
export const list = query({
  args: {},
  handler: async (ctx) => {
    const member = await reviewer(ctx);
    if (!member) return null;
    return {
      write: member.write,
      rows: await ctx.db
        .query("reviews")
        .withIndex("org", (q) => q.eq("org", member.org))
        .order("desc")
        .take(15),
    };
  },
});
export const decide = mutation({
  args: {
    revision,
    decision: v.union(v.literal("flagged"), v.literal("approved")),
  },
  handler: async (ctx, args) => {
    const member = await reviewer(ctx);
    if (!member?.write) throw Error("Reviewer permission required");
    if (args.revision.sign.length > 70 || args.revision.closed.length > 2)
      throw Error("Invalid route");
    await ctx.db.insert("reviews", { ...args, org: member.org });
  },
});
