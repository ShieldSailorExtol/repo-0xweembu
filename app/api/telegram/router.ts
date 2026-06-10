import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import { verifyTelegramInitData, signTelegramSession, findOrCreateTelegramUser } from "./auth";
import { getDb } from "../queries/connection";
import { referrals } from "@db/schema";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

export const telegramRouter = createRouter({
  auth: publicQuery
    .input(z.object({ initData: z.string() }))
    .mutation(async ({ input }) => {
      const result = verifyTelegramInitData(input.initData);
      if (!result.valid || !result.user) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid Telegram init data" });
      }
      const dbUser = await findOrCreateTelegramUser(result.user);

      // Handle referral from start_param
      if (result.startParam && result.startParam.startsWith("ref_")) {
        const referrerId = parseInt(result.startParam.replace("ref_", ""), 10);
        if (!isNaN(referrerId) && referrerId !== dbUser.id) {
          const db = getDb();
          const existing = await db
            .select()
            .from(referrals)
            .where(eq(referrals.referredId, dbUser.id))
            .limit(1);
          if (existing.length === 0) {
            await db.insert(referrals).values({ referrerId, referredId: dbUser.id }).catch(() => {});
          }
        }
      }

      const token = await signTelegramSession(result.user.id);
      return {
        token,
        user: {
          id: dbUser.id,
          telegramId: dbUser.telegramId,
          name: dbUser.name,
          username: dbUser.username,
          avatar: dbUser.avatar,
          role: dbUser.role,
        },
      };
    }),

  me: publicQuery.query(async ({ ctx }) => {
    if (!ctx.telegramUser) return null;
    return {
      id: ctx.telegramUser.id,
      telegramId: ctx.telegramUser.telegramId,
      name: ctx.telegramUser.name,
      username: ctx.telegramUser.username,
      avatar: ctx.telegramUser.avatar,
      role: ctx.telegramUser.role,
    };
  }),
});
