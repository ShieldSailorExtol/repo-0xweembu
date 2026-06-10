import { z } from "zod";
import { createRouter, telegramAuthQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { getUserNotifications, markRead, markAllRead as markAllReadQuery, getUnreadCount } from "./queries/notifications";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

export const notificationRouter = createRouter({
  list: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    return getUserNotifications(userId);
  }),

  unreadCount: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    return getUnreadCount(userId);
  }),

  markRead: telegramAuthQuery
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await markRead(input.id);
      return { ok: true };
    }),

  markAllRead: telegramAuthQuery.mutation(async ({ ctx }) => {
    const userId = getUserId(ctx);
    await markAllReadQuery(userId);
    return { ok: true };
  }),
});
