import { z } from "zod";
import { createRouter, telegramAuthQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { findGameState, upsertGameState, createGameState } from "./queries/game";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

export const gameRouter = createRouter({
  getState: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    let state = await findGameState(userId);
    if (!state) {
      state = await createGameState(userId);
    }
    if (!state) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create game state" });
    return {
      stars: Number(state.stars),
      iz: state.iz,
      izp: state.izp,
      energy: state.energy,
      maxEnergy: state.maxEnergy,
      lastEnergyUpdate: state.lastEnergyUpdate,
      clickPower: state.clickPower,
      maxEnergyLvl: state.maxEnergyLvl,
      energyRegen: state.energyRegen,
      autoClicker: state.autoClicker,
      luck: state.luck,
      totalClicks: state.totalClicks,
      totalStarsEarned: Number(state.totalStarsEarned),
      critHits: state.critHits,
      casinoGamesPlayed: state.casinoGamesPlayed,
      casinoWins: state.casinoWins,
      totalWagered: Number(state.totalWagered),
      totalWon: Number(state.totalWon),
      level: state.level,
      experience: state.experience,
      lastClickTime: state.lastClickTime,
    };
  }),

  saveState: telegramAuthQuery
    .input(
      z.object({
        stars: z.number(),
        iz: z.number(),
        izp: z.number(),
        energy: z.number(),
        maxEnergy: z.number(),
        clickPower: z.number(),
        maxEnergyLvl: z.number(),
        energyRegen: z.number(),
        autoClicker: z.number(),
        luck: z.number(),
        totalClicks: z.number(),
        totalStarsEarned: z.number(),
        critHits: z.number(),
        casinoGamesPlayed: z.number(),
        casinoWins: z.number(),
        totalWagered: z.number(),
        totalWon: z.number(),
        level: z.number(),
        experience: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      await upsertGameState(userId, {
        stars: input.stars.toString(),
        iz: input.iz,
        izp: input.izp,
        energy: input.energy,
        maxEnergy: input.maxEnergy,
        clickPower: input.clickPower,
        maxEnergyLvl: input.maxEnergyLvl,
        energyRegen: input.energyRegen,
        autoClicker: input.autoClicker,
        luck: input.luck,
        totalClicks: input.totalClicks,
        totalStarsEarned: input.totalStarsEarned.toString(),
        critHits: input.critHits,
        casinoGamesPlayed: input.casinoGamesPlayed,
        casinoWins: input.casinoWins,
        totalWagered: input.totalWagered.toString(),
        totalWon: input.totalWon.toString(),
        level: input.level,
        experience: input.experience,
      });
      return { ok: true };
    }),

  click: telegramAuthQuery
    .input(z.object({ earned: z.number(), isCritical: z.boolean(), energyCost: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });
      if (state.energy < input.energyCost) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough energy" });

      await upsertGameState(userId, {
        stars: (Number(state.stars) + input.earned).toString(),
        iz: state.iz + 1,
        energy: state.energy - input.energyCost,
        totalClicks: state.totalClicks + 1,
        totalStarsEarned: (Number(state.totalStarsEarned) + input.earned).toString(),
        critHits: input.isCritical ? state.critHits + 1 : state.critHits,
        experience: state.experience + 1,
        lastClickTime: new Date(),
      });
      return { ok: true };
    }),

  buyUpgrade: telegramAuthQuery
    .input(z.object({ type: z.string(), cost: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });
      if (Number(state.stars) < input.cost) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough stars" });

      const fieldMap: Record<string, keyof typeof state> = {
        clickPower: "clickPower",
        maxEnergy: "maxEnergyLvl",
        energyRegen: "energyRegen",
        autoClicker: "autoClicker",
        luck: "luck",
      };

      const field = fieldMap[input.type];
      if (!field) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid upgrade type" });

      const current = (state[field] as number) ?? 0;
      await upsertGameState(userId, {
        stars: (Number(state.stars) - input.cost).toString(),
        [field]: current + 1,
      });
      return { ok: true };
    }),

  addCurrency: telegramAuthQuery
    .input(z.object({ currency: z.enum(["stars", "iz", "izp"]), amount: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });
      const field = input.currency === "stars" ? "stars" : input.currency === "iz" ? "iz" : "izp";
      const current = field === "stars" ? Number(state.stars) : state[field];
      await upsertGameState(userId, { [field]: field === "stars" ? (current + input.amount).toString() : current + input.amount });
      return { ok: true };
    }),

  removeCurrency: telegramAuthQuery
    .input(z.object({ currency: z.enum(["stars", "iz", "izp"]), amount: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });
      const field = input.currency === "stars" ? "stars" : input.currency === "iz" ? "iz" : "izp";
      const current = field === "stars" ? Number(state.stars) : state[field];
      const next = Math.max(0, current - input.amount);
      await upsertGameState(userId, { [field]: field === "stars" ? next.toString() : next });
      return { ok: true };
    }),
});
