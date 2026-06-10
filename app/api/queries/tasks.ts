import { eq, desc, and } from "drizzle-orm";
import * as schema from "@db/schema";
import { getDb } from "./connection";

export async function listActiveTasks() {
  return getDb()
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.isActive, true))
    .orderBy(desc(schema.tasks.createdAt));
}

export async function listAllTasks() {
  return getDb()
    .select()
    .from(schema.tasks)
    .orderBy(desc(schema.tasks.createdAt));
}

export async function createTask(data: schema.InsertTask) {
  const db = getDb();
  await db.insert(schema.tasks).values(data);
  return listAllTasks();
}

export async function updateTask(id: number, data: Partial<schema.Task>) {
  const db = getDb();
  await db.update(schema.tasks).set(data).where(eq(schema.tasks.id, id));
  return listAllTasks();
}

export async function deleteTask(id: number) {
  const db = getDb();
  await db.delete(schema.tasks).where(eq(schema.tasks.id, id));
  return listAllTasks();
}

export async function getUserTasks(userId: number) {
  const db = getDb();
  const tasks = await listActiveTasks();
  const userTaskRows = await db
    .select()
    .from(schema.userTasks)
    .where(eq(schema.userTasks.userId, userId));

  return tasks.map((task) => {
    const ut = userTaskRows.find((u) => u.taskId === task.id);
    return {
      ...task,
      completed: ut?.completed ?? false,
      rewarded: ut?.rewarded ?? false,
      userTaskId: ut?.id,
    };
  });
}

export async function completeUserTask(userId: number, taskId: number) {
  const db = getDb();
  const existing = await db
    .select()
    .from(schema.userTasks)
    .where(and(eq(schema.userTasks.userId, userId), eq(schema.userTasks.taskId, taskId)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(schema.userTasks)
      .set({ completed: true, completedAt: new Date() })
      .where(eq(schema.userTasks.id, existing[0].id));
    return existing[0].id;
  }

  await db.insert(schema.userTasks).values({ userId, taskId, completed: true, completedAt: new Date() });
  const rows = await db
    .select()
    .from(schema.userTasks)
    .where(and(eq(schema.userTasks.userId, userId), eq(schema.userTasks.taskId, taskId)))
    .limit(1);
  return rows[0].id;
}

export async function rewardUserTask(userId: number, taskId: number) {
  const db = getDb();
  const existing = await db
    .select()
    .from(schema.userTasks)
    .where(and(eq(schema.userTasks.userId, userId), eq(schema.userTasks.taskId, taskId)))
    .limit(1);

  if (existing.length === 0) return false;
  await db
    .update(schema.userTasks)
    .set({ rewarded: true })
    .where(eq(schema.userTasks.id, existing[0].id));
  return true;
}
