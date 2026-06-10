import { z } from "zod";
import { createRouter, publicQuery, telegramAuthQuery, adminQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { listActiveTasks, listAllTasks, createTask, updateTask, deleteTask, getUserTasks, completeUserTask, rewardUserTask } from "./queries/tasks";
import { findGameState, upsertGameState } from "./queries/game";
import { createNotification } from "./queries/notifications";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

const DEFAULT_TASKS = [
  { title: "Подписаться на канал IZLOM", description: "Подпишитесь на наш Telegram-канал и заберите награду", type: "telegram" as const, targetUrl: "https://t.me/izlomc", rewardStars: "0.5", rewardIz: 100, rewardIzp: 0, isActive: true },
  { title: "Зайти на сайт IZLOM", description: "Посетите официальный сайт проекта", type: "visit" as const, targetUrl: "https://izlomc.online", rewardStars: "0.2", rewardIz: 50, rewardIzp: 0, isActive: true },
  { title: "Посмотреть видео", description: "Посмотрите наш ролик на YouTube", type: "youtube" as const, targetUrl: "https://youtube.com", rewardStars: "0.3", rewardIz: 50, rewardIzp: 0, isActive: true },
];

async function ensureDefaultTasks() {
  try {
    const existing = await listAllTasks();
    if (existing && existing.length > 0) return;
    for (const t of DEFAULT_TASKS) {
      await createTask(t);
    }
  } catch {
    // ignore seeding errors (e.g. DB not ready)
  }
}

export const taskRouter = createRouter({
  list: publicQuery.query(async () => {
    const tasks = await listActiveTasks();
    if (!tasks || tasks.length === 0) {
      await ensureDefaultTasks();
      return listActiveTasks();
    }
    return tasks;
  }),

  myTasks: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    return getUserTasks(userId);
  }),

  complete: telegramAuthQuery
    .input(z.object({ taskId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      await completeUserTask(userId, input.taskId);
      await createNotification(userId, "Задание выполнено", "Вы выполнили задание! Заберите награду в профиле.", "success");
      return { ok: true };
    }),

  claimReward: telegramAuthQuery
    .input(z.object({ taskId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const state = await findGameState(userId);
      if (!state) throw new TRPCError({ code: "NOT_FOUND", message: "Game state not found" });

      const tasks = await getUserTasks(userId);
      const task = tasks.find((t) => t.id === input.taskId);
      if (!task || !task.completed || task.rewarded) throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot claim reward" });

      await rewardUserTask(userId, input.taskId);

      const stars = Number(state.stars) + Number(task.rewardStars);
      const iz = state.iz + task.rewardIz;
      const izp = state.izp + task.rewardIzp;
      await upsertGameState(userId, {
        stars: stars.toString(),
        iz,
        izp,
      });

      await createNotification(userId, "Награда получена", `+${task.rewardStars}⭐ +${task.rewardIz}⚡ +${task.rewardIzp}💎`, "success");
      return { ok: true, rewardStars: Number(task.rewardStars), rewardIz: task.rewardIz, rewardIzp: task.rewardIzp };
    }),

  // Admin endpoints
  adminList: adminQuery.query(async () => {
    return listAllTasks();
  }),

  adminCreate: adminQuery
    .input(
      z.object({
        title: z.string(),
        description: z.string().optional(),
        type: z.enum(["youtube", "telegram", "visit", "custom"]),
        targetUrl: z.string().optional(),
        rewardStars: z.number().default(0),
        rewardIz: z.number().default(0),
        rewardIzp: z.number().default(0),
        isActive: z.boolean().default(true),
      }),
    )
    .mutation(async ({ input }) => {
      return createTask({
        title: input.title,
        description: input.description,
        type: input.type,
        targetUrl: input.targetUrl,
        rewardStars: input.rewardStars.toString(),
        rewardIz: input.rewardIz,
        rewardIzp: input.rewardIzp,
        isActive: input.isActive,
      });
    }),

  adminUpdate: adminQuery
    .input(
      z.object({
        id: z.number(),
        title: z.string().optional(),
        description: z.string().optional(),
        type: z.enum(["youtube", "telegram", "visit", "custom"]).optional(),
        targetUrl: z.string().optional(),
        rewardStars: z.number().optional().transform((n) => n?.toString()),
        rewardIz: z.number().optional(),
        rewardIzp: z.number().optional(),
        isActive: z.boolean().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return updateTask(id, data);
    }),

  adminDelete: adminQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return deleteTask(input.id);
    }),
});
