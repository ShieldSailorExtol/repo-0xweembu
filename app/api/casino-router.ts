import { z } from "zod";
import { createRouter, telegramAuthQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { addCasinoHistory, getCasinoHistory } from "./queries/casino";
import { findGameState, upsertGameState } from "./queries/game";
import { createNotification } from "./queries/notifications";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

export const casinoRouter = createRouter({
  history: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    return getCasinoHistory(userId);
  }),

  play: telegramAuthQuery
    .input(z.object({ game: z.string(), bet: z.number(), win: z.number(), multiplier: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });
      if (state.izp < input.bet) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough IZP" });

      const newIzp = state.izp - input.bet + input.win;
      const newWagered = Number(state.totalWagered) + input.bet;
      const newWon = Number(state.totalWon) + input.win;
      const newGames = state.casinoGamesPlayed + 1;
      const newWins = input.win > 0 ? state.casinoWins + 1 : state.casinoWins;

      await upsertGameState(userId, {
        izp: newIzp,
        totalWagered: newWagered.toString(),
        totalWon: newWon.toString(),
        casinoGamesPlayed: newGames,
        casinoWins: newWins,
      });

      await addCasinoHistory(userId, input.game, input.bet, input.win, input.multiplier);

      if (input.win > input.bet * 10) {
        await createNotification(userId, "Большой выигрыш!", `+${input.win} IZP в ${input.game}`, "casino");
      }

      return { ok: true, newIzp };
    }),
});
