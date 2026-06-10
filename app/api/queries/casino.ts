import { eq, desc } from "drizzle-orm";
import * as schema from "@db/schema";
import { getDb } from "./connection";

export async function addCasinoHistory(userId: number, game: string, bet: number, win: number, multiplier: number) {
  const db = getDb();
  await db.insert(schema.casinoHistory).values([{ userId, game, bet: bet.toString(), win: win.toString(), multiplier: multiplier.toString() }]);
}

export async function getCasinoHistory(userId: number, limit = 50) {
  return getDb()
    .select()
    .from(schema.casinoHistory)
    .where(eq(schema.casinoHistory.userId, userId))
    .orderBy(desc(schema.casinoHistory.createdAt))
    .limit(limit);
}

export async function getGlobalCasinoStats() {
  const db = getDb();
  const rows = await db.select().from(schema.casinoHistory);
  const totalWagered = rows.reduce((sum, r) => sum + Number(r.bet), 0);
  const totalWon = rows.reduce((sum, r) => sum + Number(r.win), 0);
  return { totalWagered, totalWon, gamesPlayed: rows.length };
}
