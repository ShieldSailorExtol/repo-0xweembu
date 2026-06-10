import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import type { User } from "@db/schema";
import { authenticateRequest } from "./kimi/auth";
import { verifyTelegramSession } from "./telegram/auth";
import { getDb } from "./queries/connection";
import { users } from "@db/schema";
import { eq } from "drizzle-orm";

export type TrpcContext = {
  req: Request;
  resHeaders: Headers;
  user?: User;
  telegramUser?: User;
};

export async function createContext(
  opts: FetchCreateContextFnOptions,
): Promise<TrpcContext> {
  const ctx: TrpcContext = { req: opts.req, resHeaders: opts.resHeaders };

  // Try Kimi OAuth auth
  try {
    ctx.user = await authenticateRequest(opts.req.headers);
  } catch {
    // Kimi auth is optional
  }

  // Try Telegram Mini App auth
  try {
    const telegramToken = opts.req.headers.get("x-telegram-auth");
    if (telegramToken) {
      const telegramUserId = await verifyTelegramSession(telegramToken);
      if (telegramUserId) {
        const rows = await getDb()
          .select()
          .from(users)
          .where(eq(users.telegramId, telegramUserId))
          .limit(1);
        if (rows.length > 0) {
          ctx.telegramUser = rows[0];
        }
      }
    }
  } catch {
    // Telegram auth is optional
  }

  return ctx;
}
