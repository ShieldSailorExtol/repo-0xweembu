import { eq } from "drizzle-orm";
import * as schema from "@db/schema";
import { getDb } from "./connection";

export async function findGameState(userId: number) {
  const rows = await getDb()
    .select()
    .from(schema.gameStates)
    .where(eq(schema.gameStates.userId, userId))
    .limit(1);
  return rows.at(0);
}

export async function upsertGameState(userId: number, data: Partial<schema.GameState>) {
  const db = getDb();
  const existing = await findGameState(userId);
  if (existing) {
    await db.update(schema.gameStates).set(data).where(eq(schema.gameStates.id, existing.id));
    return { ...existing, ...data };
  }
  await db.insert(schema.gameStates).values({ userId, ...data } as schema.GameState);
  return findGameState(userId);
}

export async function createGameState(userId: number) {
  const db = getDb();
  await db.insert(schema.gameStates).values({ userId });
  return findGameState(userId);
}
