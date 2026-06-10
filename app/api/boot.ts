import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { createOAuthCallbackHandler } from "./kimi/auth";
import { Paths } from "@contracts/constants";
import { createServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { setupSocketHandlers } from "./socket/server";

const app = new Hono<{ Bindings: HttpBindings }>();

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));
app.get(Paths.oauthCallback, createOAuthCallbackHandler());
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});
function formatBotEvent(event: string, p: Record<string, unknown>): string | null {
  switch (event) {
    case "case_win":
      return `🎁 *Дроп из кейса!*\nКейс: ${p.case}\nПриз: *${p.item}* (${p.rarity})\nЦенность: +${p.value} 💎`;
    case "subscription":
      return `⭐️ *Подписка оформлена*\nТариф: ${p.plan}\nСписано: ${p.price} IZP`;
    case "slot_win":
      return `🎰 *Крупный выигрыш в слотах!*\nВыигрыш: +${p.amount} 💎 (x${p.multiplier})`;
    case "crash_cashout":
      return `🚀 *Краш — успешный вывод!*\nКоэффициент: x${p.multiplier}\nВыигрыш: +${p.amount} 💎`;
    case "task_reward":
      return `✅ *Задание выполнено*\n${p.title}\nНаграда: ${p.reward}`;
    default:
      return null;
  }
}

app.post("/api/bot-notify", async (c) => {
  try {
    const body = await c.req.json<{ event: string; payload?: Record<string, unknown>; userId?: number | null }>();
    const token = env.telegramBotToken;
    const userId = body.userId;
    const text = formatBotEvent(body.event, body.payload ?? {});
    if (token && userId && text) {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: userId, text, parse_mode: "Markdown" }),
      }).catch(() => undefined);
    }
    return c.json({ ok: true });
  } catch {
    return c.json({ ok: false }, 200);
  }
});

app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  const { getRequestListener } = await import("@hono/node-server");
  const listener = getRequestListener(app.fetch);
  const httpServer = createServer(listener);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
  });
  setupSocketHandlers(io);

  httpServer.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    console.log(`Socket.io attached`);
  });
}
