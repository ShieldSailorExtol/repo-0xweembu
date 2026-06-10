import { z } from "zod";
import { createRouter, adminQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { users, gameStates, sportBets, casinoHistory, promoCodes, withdrawals } from "@db/schema";
import { desc, sql, eq } from "drizzle-orm";
import { findGameState, upsertGameState } from "./queries/game";

export const adminRouter = createRouter({
  stats: adminQuery.query(async () => {
    const db = getDb();
    const userCount = await db.select({ count: sql<number>`count(*)` }).from(users);
    const gameStateRows = await db.select().from(gameStates);
    const totalStars = gameStateRows.reduce((s: number, r) => s + Number(r.stars), 0);
    const totalIzp = gameStateRows.reduce((s: number, r) => s + r.izp, 0);
    const casinoRows = await db.select().from(casinoHistory);
    const totalWagered = casinoRows.reduce((s: number, r) => s + Number(r.bet), 0);
    const totalWon = casinoRows.reduce((s: number, r) => s + Number(r.win), 0);

    return {
      users: userCount[0]?.count ?? 0,
      totalStars,
      totalIzp,
      totalWagered,
      totalWon,
      casinoGames: casinoRows.length,
    };
  }),

  users: adminQuery.query(async () => {
    const db = getDb();
    return db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        telegramId: users.telegramId,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));
  }),

  userDetail: adminQuery
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      const userRows = await db.select().from(users).where(sql`${users.id} = ${input.userId}`).limit(1);
      const gameRows = await db.select().from(gameStates).where(sql`${gameStates.userId} = ${input.userId}`).limit(1);
      const bets = await db.select().from(sportBets).where(sql`${sportBets.userId} = ${input.userId}`).orderBy(desc(sportBets.createdAt));
      const casino = await db.select().from(casinoHistory).where(sql`${casinoHistory.userId} = ${input.userId}`).orderBy(desc(casinoHistory.createdAt));
      return { user: userRows[0] ?? null, gameState: gameRows[0] ?? null, bets, casinoHistory: casino };
    }),

  // Promo codes
  promoList: adminQuery.query(async () => {
    const db = getDb();
    return db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
  }),

  promoCreate: adminQuery
    .input(
      z.object({
        code: z.string().min(1),
        discountType: z.enum(["percent", "fixed"]),
        discountValue: z.number().min(0),
        maxUses: z.number().min(0),
        expiresAt: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      await db.insert(promoCodes).values({
        code: input.code.toUpperCase(),
        discountType: input.discountType,
        discountValue: input.discountValue,
        maxUses: input.maxUses,
        createdBy: ctx.user?.id ?? ctx.telegramUser?.id,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      });
      return { ok: true };
    }),

  promoDelete: adminQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db.update(promoCodes).set({ isActive: false }).where(eq(promoCodes.id, input.id));
      return { ok: true };
    }),

  // Withdrawals
  withdrawalList: adminQuery.query(async () => {
    const db = getDb();
    return db.select().from(withdrawals).orderBy(desc(withdrawals.createdAt)).limit(100);
  }),

  withdrawalUpdate: adminQuery
    .input(z.object({ id: z.number(), status: z.enum(["approved", "rejected", "completed"]), adminNote: z.string().optional() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await db
        .update(withdrawals)
        .set({ status: input.status, adminNote: input.adminNote, processedAt: new Date() })
        .where(eq(withdrawals.id, input.id));
      return { ok: true };
    }),

  // Gift coins to user
  giftCoins: adminQuery
    .input(z.object({ userId: z.number(), stars: z.number().default(0), iz: z.number().default(0), izp: z.number().default(0) }))
    .mutation(async ({ input }) => {
      const state = await findGameState(input.userId);
      if (!state) throw new Error("Game state not found");
      await upsertGameState(input.userId, {
        stars: (Number(state.stars) + input.stars).toString(),
        iz: state.iz + input.iz,
        izp: state.izp + input.izp,
      });
      return { ok: true };
    }),
});
