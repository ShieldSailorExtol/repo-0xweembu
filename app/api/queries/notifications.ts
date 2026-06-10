import { eq, desc, and } from "drizzle-orm";
import * as schema from "@db/schema";
import { getDb } from "./connection";

export async function createNotification(userId: number, title: string, message: string, type: schema.Notification["type"]) {
  const db = getDb();
  await db.insert(schema.notifications).values({ userId, title, message, type });
}

export async function getUserNotifications(userId: number) {
  return getDb()
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, userId))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(50);
}

export async function markRead(notificationId: number) {
  const db = getDb();
  await db.update(schema.notifications).set({ read: true }).where(eq(schema.notifications.id, notificationId));
}

export async function markAllRead(userId: number) {
  const db = getDb();
  await db.update(schema.notifications).set({ read: true }).where(eq(schema.notifications.userId, userId));
}

export async function getUnreadCount(userId: number) {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), eq(schema.notifications.read, false)));
  return rows.length;
}
