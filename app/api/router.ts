import { authRouter } from "./auth-router";
import { telegramRouter } from "./telegram/router";
import { gameRouter } from "./game-router";
import { taskRouter } from "./task-router";
import { casinoRouter } from "./casino-router";
import { sportRouter } from "./sport-router";
import { notificationRouter } from "./notification-router";
import { adminRouter } from "./admin-router";
import { paymentRouter } from "./payment-router";
import { withdrawalRouter } from "./withdrawal-router";
import { referralRouter } from "./referral-router";
import { shopRouter } from "./shop-router";
import { createRouter, publicQuery } from "./middleware";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  telegram: telegramRouter,
  game: gameRouter,
  task: taskRouter,
  casino: casinoRouter,
  sport: sportRouter,
  notification: notificationRouter,
  admin: adminRouter,
  payment: paymentRouter,
  withdrawal: withdrawalRouter,
  referral: referralRouter,
  shop: shopRouter,
});

export type AppRouter = typeof appRouter;
