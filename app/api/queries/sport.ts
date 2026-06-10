import { eq, desc, gte } from "drizzle-orm";
import * as schema from "@db/schema";
import { getDb } from "./connection";

export async function listUpcomingEvents() {
  return getDb()
    .select()
    .from(schema.sportEvents)
    .where(gte(schema.sportEvents.startsAt, new Date()))
    .orderBy(schema.sportEvents.startsAt);
}

export async function listActiveEvents() {
  return getDb()
    .select()
    .from(schema.sportEvents)
    .where(eq(schema.sportEvents.status, "upcoming"))
    .orderBy(schema.sportEvents.startsAt);
}

export async function listAllEvents() {
  return getDb()
    .select()
    .from(schema.sportEvents)
    .orderBy(desc(schema.sportEvents.createdAt));
}

export async function createEvent(data: schema.InsertSportEvent) {
  const db = getDb();
  await db.insert(schema.sportEvents).values(data);
  return listAllEvents();
}

export async function updateEvent(id: number, data: Partial<schema.SportEvent>) {
  const db = getDb();
  await db.update(schema.sportEvents).set(data).where(eq(schema.sportEvents.id, id));
  return listAllEvents();
}

export async function deleteEvent(id: number) {
  const db = getDb();
  await db.delete(schema.sportEvents).where(eq(schema.sportEvents.id, id));
  return listAllEvents();
}

export async function placeBet(userId: number, eventId: number, amount: number, choice: "a" | "b" | "draw", odds: number) {
  const db = getDb();
  await db.insert(schema.sportBets).values([{ userId, eventId, amount: amount.toString(), choice, odds: odds.toString() }]);
}

export async function getUserBets(userId: number) {
  return getDb()
    .select()
    .from(schema.sportBets)
    .where(eq(schema.sportBets.userId, userId))
    .orderBy(desc(schema.sportBets.createdAt));
}

export async function getEventBets(eventId: number) {
  return getDb()
    .select()
    .from(schema.sportBets)
    .where(eq(schema.sportBets.eventId, eventId));
}

export async function settleBet(id: number, status: "won" | "lost" | "cancelled", payout: number) {
  const db = getDb();
  await db
    .update(schema.sportBets)
    .set({ status, payout: payout.toString(), settledAt: new Date() })
    .where(eq(schema.sportBets.id, id));
}
