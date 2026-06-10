import { z } from "zod";
import { createRouter, telegramAuthQuery, adminQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { findGameState, upsertGameState } from "./queries/game";
import { getDb } from "./queries/connection";
import { withdrawals, referrals, users } from "@db/schema";
import { eq, sql, count } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

export const withdrawalRouter = createRouter({
  myStats: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    const db = getDb();
    const refCount = await db
      .select({ count: count() })
      .from(referrals)
      .where(eq(referrals.referrerId, userId));
    const myWithdrawals = await db
      .select()
      .from(withdrawals)
      .where(eq(withdrawals.userId, userId))
      .orderBy(sql`${withdrawals.createdAt} DESC`)
      .limit(20);
    return {
      referralCount: refCount[0]?.count ?? 0,
      canWithdraw: (refCount[0]?.count ?? 0) >= 5,
      link: `https://t.me/izlomc_bot?start=ref_${userId}`,
      withdrawals: myWithdrawals,
    };
  }),

  create: telegramAuthQuery
    .input(
      z.object({
        type: z.enum(["stars", "izp"]),
        amount: z.number().min(1),
        telegramUsername: z.string().min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const db = getDb();
      const refCount = await db
        .select({ count: count() })
        .from(referrals)
        .where(eq(referrals.referrerId, userId));

      if ((refCount[0]?.count ?? 0) < 5) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Нужно пригласить минимум 5 пользователей" });
      }

      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });

      const balance = input.type === "stars" ? Number(state.stars) : state.izp;
      if (balance < input.amount) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Недостаточно средств" });
      }

      await db.insert(withdrawals).values({
        userId,
        type: input.type,
        amount: String(input.amount),
        telegramUsername: input.telegramUsername,
        status: "pending",
      });

      if (input.type === "stars") {
        await upsertGameState(userId, { stars: (balance - input.amount).toString() });
      } else {
        await upsertGameState(userId, { izp: balance - input.amount });
      }

      return { ok: true };
    }),

  // Admin
  adminList: adminQuery.query(async () => {
    const db = getDb();
    return db
      .select()
      .from(withdrawals)
      .orderBy(sql`${withdrawals.createdAt} DESC`)
      .limit(100);
  }),

  adminUpdate: adminQuery
    .input(z.object({ id: z.number(), status: z.enum(["approved", "rejected", "completed"]), adminNote: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db
        .update(withdrawals)
        .set({ status: input.status, adminNote: input.adminNote, processedAt: new Date() })
        .where(eq(withdrawals.id, input.id));
      return { ok: true };
    }),
});
