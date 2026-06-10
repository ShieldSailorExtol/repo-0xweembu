import { z } from "zod";
import { createRouter, telegramAuthQuery, adminQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { findGameState, upsertGameState } from "./queries/game";
import { getDb } from "./queries/connection";
import { skins, userSkins } from "@db/schema";
import { eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

export const shopRouter = createRouter({
  skins: telegramAuthQuery.query(async () => {
    const db = getDb();
    return db.select().from(skins).where(eq(skins.isActive, true)).orderBy(sql`${skins.priceIz} ASC`);
  }),

  mySkins: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    const db = getDb();
    const owned = await db
      .select()
      .from(userSkins)
      .where(eq(userSkins.userId, userId));
    return owned;
  }),

  equip: telegramAuthQuery
    .input(z.object({ skinId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const db = getDb();
      await db
        .update(userSkins)
        .set({ isEquipped: false })
        .where(eq(userSkins.userId, userId));
      await db
        .update(userSkins)
        .set({ isEquipped: true })
        .where(eq(userSkins.id, input.skinId));
      return { ok: true };
    }),

  buy: telegramAuthQuery
    .input(z.object({ skinId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const db = getDb();
      const skinRows = await db
        .select()
        .from(skins)
        .where(eq(skins.id, input.skinId))
        .limit(1);

      if (skinRows.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Skin not found" });
      }

      const skin = skinRows[0];
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });

      if (state.iz < skin.priceIz) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Недостаточно IZ" });
      }

      const existing = await db
        .select()
        .from(userSkins)
        .where(sql`${userSkins.userId} = ${userId} AND ${userSkins.skinId} = ${input.skinId}`)
        .limit(1);

      if (existing.length > 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Skin already owned" });
      }

      await upsertGameState(userId, { iz: state.iz - skin.priceIz });
      await db.insert(userSkins).values({ userId, skinId: input.skinId, isEquipped: false });

      return { ok: true };
    }),

  // Admin
  adminCreateSkin: adminQuery
    .input(
      z.object({
        name: z.string().min(1),
        description: z.string().optional(),
        priceIz: z.number().min(0),
        clickBonus: z.string().default("0"),
        starBonus: z.string().default("0"),
        critBonus: z.string().default("0"),
        color: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.insert(skins).values({
        name: input.name,
        description: input.description,
        priceIz: input.priceIz,
        clickBonus: input.clickBonus,
        starBonus: input.starBonus,
        critBonus: input.critBonus,
        color: input.color,
      });
      return { ok: true };
    }),

  adminDeleteSkin: adminQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.update(skins).set({ isActive: false }).where(eq(skins.id, input.id));
      return { ok: true };
    }),
});
