import { z } from "zod";
import { createRouter, telegramAuthQuery, adminQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { getDb } from "./queries/connection";
import { referrals, users } from "@db/schema";
import { eq, sql, count } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

export const referralRouter = createRouter({
  myReferrals: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    const db = getDb();
    const refCount = await db
      .select({ count: count() })
      .from(referrals)
      .where(eq(referrals.referrerId, userId));
    const myRefs = await db
      .select()
      .from(referrals)
      .where(eq(referrals.referrerId, userId))
      .orderBy(sql`${referrals.createdAt} DESC`)
      .limit(50);
    return {
      count: refCount[0]?.count ?? 0,
      referrals: myRefs,
      link: `https://t.me/izlomc_bot?start=ref_${userId}`,
    };
  }),

  register: telegramAuthQuery
    .input(z.object({ referrerId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      if (userId === input.referrerId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot refer yourself" });
      }
      const db = getDb();
      const existing = await db
        .select()
        .from(referrals)
        .where(eq(referrals.referredId, userId))
        .limit(1);
      if (existing.length > 0) {
        return { ok: false, error: "Already has a referrer" };
      }
      await db.insert(referrals).values({ referrerId: input.referrerId, referredId: userId });
      return { ok: true };
    }),

  // Admin
  adminList: adminQuery.query(async () => {
    const db = getDb();
    return db.select().from(referrals).orderBy(sql`${referrals.createdAt} DESC`).limit(200);
  }),
});
