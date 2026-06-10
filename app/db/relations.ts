import { relations } from "drizzle-orm";
import * as schema from "./schema";

export const usersRelations = relations(schema.users, ({ many }) => ({
  gameStates: many(schema.gameStates),
  casinoHistory: many(schema.casinoHistory),
  userTasks: many(schema.userTasks),
  sportBets: many(schema.sportBets),
  notifications: many(schema.notifications),
}));

export const gameStatesRelations = relations(schema.gameStates, ({ one }) => ({
  user: one(schema.users, { fields: [schema.gameStates.userId], references: [schema.users.id] }),
}));

export const tasksRelations = relations(schema.tasks, ({ many }) => ({
  userTasks: many(schema.userTasks),
}));

export const userTasksRelations = relations(schema.userTasks, ({ one }) => ({
  user: one(schema.users, { fields: [schema.userTasks.userId], references: [schema.users.id] }),
  task: one(schema.tasks, { fields: [schema.userTasks.taskId], references: [schema.tasks.id] }),
}));

export const casinoHistoryRelations = relations(schema.casinoHistory, ({ one }) => ({
  user: one(schema.users, { fields: [schema.casinoHistory.userId], references: [schema.users.id] }),
}));

export const sportEventsRelations = relations(schema.sportEvents, ({ many }) => ({
  bets: many(schema.sportBets),
}));

export const sportBetsRelations = relations(schema.sportBets, ({ one }) => ({
  user: one(schema.users, { fields: [schema.sportBets.userId], references: [schema.users.id] }),
  event: one(schema.sportEvents, { fields: [schema.sportBets.eventId], references: [schema.sportEvents.id] }),
}));

export const notificationsRelations = relations(schema.notifications, ({ one }) => ({
  user: one(schema.users, { fields: [schema.notifications.userId], references: [schema.users.id] }),
}));
