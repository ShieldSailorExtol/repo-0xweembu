import { z } from "zod";
import { createRouter, publicQuery, telegramAuthQuery, adminQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { listActiveEvents, listAllEvents, createEvent, updateEvent, deleteEvent, placeBet, getUserBets, settleBet } from "./queries/sport";
import { findGameState, upsertGameState } from "./queries/game";
import { createNotification } from "./queries/notifications";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

// Sports that support a draw outcome (3-way market). Others use 2-way.
const DRAW_SPORTS = new Set(["Soccer", "Rugby", "Cricket", "Ice Hockey"]);

// Map TheSportsDB sport names to RU labels shown in the UI.
const SPORT_LABELS: Record<string, string> = {
  Soccer: "Футбол",
  Basketball: "Баскетбол",
  Baseball: "Бейсбол",
  "Ice Hockey": "Хоккей",
  "American Football": "Ам. футбол",
  "Motorsport": "Автоспорт",
  Rugby: "Регби",
  Tennis: "Теннис",
  Fighting: "ММА",
  Cricket: "Крикет",
  Badminton: "Бадминтон",
};

// Popular leagues used to pull real upcoming fixtures regardless of date.
const POPULAR_LEAGUES = [
  4328, // English Premier League (Soccer)
  4335, // La Liga (Soccer)
  4332, // Serie A (Soccer)
  4331, // Bundesliga (Soccer)
  4387, // NBA (Basketball)
  4424, // MLB (Baseball)
  4380, // NHL (Ice Hockey)
  4391, // NFL (American Football)
  4443, // UFC (Fighting)
];

function normalizeEvent(e: any) {
  const home = e.strHomeTeam || e.strEvent?.split(" vs ")[0];
  const away = e.strAwayTeam || e.strEvent?.split(" vs ")[1];
  if (!home || !away) return null;
  const dateStr = e.strTimestamp || `${e.dateEvent}T${e.strTime || "12:00:00"}`;
  const startsAt = new Date(/(\+|Z)/.test(dateStr) ? dateStr : `${dateStr}+00:00`);
  if (isNaN(startsAt.getTime())) return null;
  return { home, away, startsAt, sport: e.strSport || "Soccer" };
}

async function syncTheSportsDBEvents() {
  try {
    const collected: any[] = [];

    // 1) Real upcoming fixtures from popular leagues (works year-round).
    await Promise.all(
      POPULAR_LEAGUES.map(async (lg) => {
        try {
          const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/eventsnextleague.php?id=${lg}`);
          if (!res.ok) return;
          const data = (await res.json()) as { events?: any[] };
          if (data.events) collected.push(...data.events);
        } catch {
          // ignore single-league failures
        }
      }),
    );

    // 2) Fill in with events scheduled for the next few days.
    const today = new Date();
    const dates = [0, 1, 2].map((d) => {
      const dt = new Date(today);
      dt.setDate(dt.getDate() + d);
      return dt.toISOString().split("T")[0];
    });
    for (const d of dates) {
      try {
        const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/eventsday.php?d=${d}`);
        if (!res.ok) continue;
        const data = (await res.json()) as { events?: any[] };
        if (data.events) collected.push(...data.events);
      } catch {
        // ignore single-day failures
      }
    }

    const existing = await listAllEvents();
    const seen = new Set(existing.map((ex: any) => ex.title));
    let added = 0;
    for (const raw of collected) {
      if (added >= 15) break;
      const e = normalizeEvent(raw);
      if (!e) continue;
      const title = `${e.home} vs ${e.away}`;
      if (seen.has(title)) continue;
      seen.add(title);
      const hasDraw = DRAW_SPORTS.has(e.sport);
      try {
        await createEvent({
          title,
          sportType: SPORT_LABELS[e.sport] || e.sport,
          teamA: e.home,
          teamB: e.away,
          oddsA: (1.4 + Math.random() * 2.2).toFixed(2),
          oddsB: (1.4 + Math.random() * 2.2).toFixed(2),
          oddsDraw: hasDraw ? (2.8 + Math.random() * 1.5).toFixed(2) : "0.00",
          startsAt: e.startsAt,
          status: "upcoming",
        } as any);
        added++;
      } catch (err) {
        console.error("[sportsync] createEvent failed", title, err);
      }
    }
  } catch {
    // silently ignore external API errors
  }
}

export const sportRouter = createRouter({
  events: publicQuery.query(async () => {
    const events = await listActiveEvents();
    if (!events || events.length === 0) {
      await syncTheSportsDBEvents();
      return listActiveEvents();
    }
    return events;
  }),

  allEvents: publicQuery.query(async () => {
    return listAllEvents();
  }),

  myBets: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    return getUserBets(userId);
  }),

  placeBet: telegramAuthQuery
    .input(z.object({ eventId: z.number(), amount: z.number(), choice: z.enum(["a", "b", "draw"]), odds: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });
      if (state.izp < input.amount) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough IZP" });

      await upsertGameState(userId, { izp: state.izp - input.amount });
      await placeBet(userId, input.eventId, input.amount, input.choice, input.odds);
      await createNotification(userId, "Ставка принята", `Ставка ${input.amount} IZP на событие #${input.eventId}`, "sport");
      return { ok: true };
    }),

  // Admin
  adminList: adminQuery.query(async () => {
    return listAllEvents();
  }),

  adminCreate: adminQuery
    .input(
      z.object({
        title: z.string(),
        sportType: z.string(),
        teamA: z.string(),
        teamB: z.string(),
        oddsA: z.number().transform((n) => n.toFixed(2)),
        oddsB: z.number().transform((n) => n.toFixed(2)),
        oddsDraw: z.number().default(0).transform((n) => n.toFixed(2)),
        startsAt: z.string().transform((s) => new Date(s)),
      }),
    )
    .mutation(async ({ input }) => {
      return createEvent(input as any);
    }),

  adminUpdate: adminQuery
    .input(
      z.object({
        id: z.number(),
        title: z.string().optional(),
        sportType: z.string().optional(),
        teamA: z.string().optional(),
        teamB: z.string().optional(),
        oddsA: z.number().optional().transform((n) => n?.toFixed(2)),
        oddsB: z.number().optional().transform((n) => n?.toFixed(2)),
        oddsDraw: z.number().optional().transform((n) => n?.toFixed(2)),
        startsAt: z.string().transform((s) => new Date(s)).optional(),
        status: z.enum(["upcoming", "live", "finished", "cancelled"]).optional(),
        result: z.enum(["a", "b", "draw"]).nullable().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return updateEvent(id, data);
    }),

  adminDelete: adminQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return deleteEvent(input.id);
    }),

  adminSettle: adminQuery
    .input(z.object({ betId: z.number(), status: z.enum(["won", "lost", "cancelled"]), payout: z.number() }))
    .mutation(async ({ input }) => {
      await settleBet(input.betId, input.status, input.payout);
      return { ok: true };
    }),
});
