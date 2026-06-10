import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
  decimal,
  boolean,
  bigint,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).unique(),
  telegramId: bigint("telegramId", { mode: "number", unsigned: true }).unique(),
  username: varchar("username", { length: 255 }),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull().$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const gameStates = mysqlTable("gameStates", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull().unique(),
  stars: decimal("stars", { precision: 18, scale: 4 }).default("0").notNull(),
  iz: int("iz").default(0).notNull(),
  izp: int("izp").default(0).notNull(),
  energy: int("energy").default(500).notNull(),
  maxEnergy: int("maxEnergy").default(500).notNull(),
  lastEnergyUpdate: timestamp("lastEnergyUpdate").defaultNow().notNull(),
  clickPower: int("clickPower").default(0).notNull(),
  maxEnergyLvl: int("maxEnergyLvl").default(0).notNull(),
  energyRegen: int("energyRegen").default(0).notNull(),
  autoClicker: int("autoClicker").default(0).notNull(),
  luck: int("luck").default(0).notNull(),
  totalClicks: int("totalClicks").default(0).notNull(),
  totalStarsEarned: decimal("totalStarsEarned", { precision: 18, scale: 4 }).default("0").notNull(),
  critHits: int("critHits").default(0).notNull(),
  casinoGamesPlayed: int("casinoGamesPlayed").default(0).notNull(),
  casinoWins: int("casinoWins").default(0).notNull(),
  totalWagered: decimal("totalWagered", { precision: 18, scale: 4 }).default("0").notNull(),
  totalWon: decimal("totalWon", { precision: 18, scale: 4 }).default("0").notNull(),
  level: int("level").default(1).notNull(),
  experience: int("experience").default(0).notNull(),
  lastClickTime: timestamp("lastClickTime"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull().$onUpdate(() => new Date()),
});

export type GameState = typeof gameStates.$inferSelect;

export const tasks = mysqlTable("tasks", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  type: mysqlEnum("type", ["youtube", "telegram", "visit", "custom"]).notNull(),
  targetUrl: text("targetUrl"),
  rewardStars: decimal("rewardStars", { precision: 18, scale: 4 }).default("0").notNull(),
  rewardIz: int("rewardIz").default(0).notNull(),
  rewardIzp: int("rewardIzp").default(0).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;

export const userTasks = mysqlTable("userTasks", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  taskId: bigint("taskId", { mode: "number", unsigned: true }).notNull(),
  completed: boolean("completed").default(false).notNull(),
  rewarded: boolean("rewarded").default(false).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type UserTask = typeof userTasks.$inferSelect;

export const casinoHistory = mysqlTable("casinoHistory", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  game: varchar("game", { length: 50 }).notNull(),
  bet: decimal("bet", { precision: 18, scale: 4 }).notNull(),
  win: decimal("win", { precision: 18, scale: 4 }).notNull(),
  multiplier: decimal("multiplier", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CasinoHistory = typeof casinoHistory.$inferSelect;

export const sportEvents = mysqlTable("sportEvents", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  sportType: varchar("sportType", { length: 50 }).notNull(),
  teamA: varchar("teamA", { length: 100 }).notNull(),
  teamB: varchar("teamB", { length: 100 }).notNull(),
  oddsA: decimal("oddsA", { precision: 6, scale: 2 }).notNull(),
  oddsB: decimal("oddsB", { precision: 6, scale: 2 }).notNull(),
  oddsDraw: decimal("oddsDraw", { precision: 6, scale: 2 }).default("0.00").notNull(),
  startsAt: timestamp("startsAt").notNull(),
  status: mysqlEnum("status", ["upcoming", "live", "finished", "cancelled"]).default("upcoming").notNull(),
  result: mysqlEnum("result", ["a", "b", "draw"]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SportEvent = typeof sportEvents.$inferSelect;
export type InsertSportEvent = typeof sportEvents.$inferInsert;

export const sportBets = mysqlTable("sportBets", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  eventId: bigint("eventId", { mode: "number", unsigned: true }).notNull(),
  amount: decimal("amount", { precision: 18, scale: 4 }).notNull(),
  choice: mysqlEnum("choice", ["a", "b", "draw"]).notNull(),
  odds: decimal("odds", { precision: 6, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["pending", "won", "lost", "cancelled"]).default("pending").notNull(),
  payout: decimal("payout", { precision: 18, scale: 4 }).default("0").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  settledAt: timestamp("settledAt"),
});

export type SportBet = typeof sportBets.$inferSelect;

export const notifications = mysqlTable("notifications", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  type: mysqlEnum("type", ["info", "success", "warning", "casino", "sport", "task"]).default("info").notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;

export const promoCodes = mysqlTable("promoCodes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  discountType: mysqlEnum("discountType", ["percent", "fixed"]).default("percent").notNull(),
  discountValue: int("discountValue").notNull(),
  maxUses: int("maxUses").default(0).notNull(), // 0 = unlimited
  usesCount: int("usesCount").default(0).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdBy: bigint("createdBy", { mode: "number", unsigned: true }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt"),
});

export type PromoCode = typeof promoCodes.$inferSelect;

export const payments = mysqlTable("payments", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  amountRub: int("amountRub").notNull(),
  izpAmount: int("izpAmount").notNull(),
  promoCodeId: bigint("promoCodeId", { mode: "number", unsigned: true }),
  bonusPercent: int("bonusPercent").default(0).notNull(),
  yookassaPaymentId: varchar("yookassaPaymentId", { length: 255 }),
  status: mysqlEnum("status", ["pending", "paid", "failed", "cancelled"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  paidAt: timestamp("paidAt"),
});

export type Payment = typeof payments.$inferSelect;

export const withdrawals = mysqlTable("withdrawals", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  type: mysqlEnum("type", ["stars", "izp"]).notNull(),
  amount: decimal("amount", { precision: 18, scale: 4 }).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected", "completed"]).default("pending").notNull(),
  telegramUsername: varchar("telegramUsername", { length: 255 }),
  adminNote: text("adminNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  processedAt: timestamp("processedAt"),
});

export type Withdrawal = typeof withdrawals.$inferSelect;

export const referrals = mysqlTable("referrals", {
  id: serial("id").primaryKey(),
  referrerId: bigint("referrerId", { mode: "number", unsigned: true }).notNull(),
  referredId: bigint("referredId", { mode: "number", unsigned: true }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Referral = typeof referrals.$inferSelect;

export const skins = mysqlTable("skins", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  priceIz: int("priceIz").notNull(),
  clickBonus: decimal("clickBonus", { precision: 10, scale: 4 }).default("0").notNull(),
  starBonus: decimal("starBonus", { precision: 10, scale: 4 }).default("0").notNull(),
  critBonus: decimal("critBonus", { precision: 10, scale: 4 }).default("0").notNull(),
  iconUrl: varchar("iconUrl", { length: 255 }),
  color: varchar("color", { length: 50 }),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Skin = typeof skins.$inferSelect;

export const userSkins = mysqlTable("userSkins", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  skinId: bigint("skinId", { mode: "number", unsigned: true }).notNull(),
  isEquipped: boolean("isEquipped").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type UserSkin = typeof userSkins.$inferSelect;
