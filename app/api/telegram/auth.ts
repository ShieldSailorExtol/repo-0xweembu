import { createHmac, timingSafeEqual } from "crypto";
import * as jose from "jose";
import { env } from "../lib/env";
import { getDb } from "../queries/connection";
import { users } from "@db/schema";
import { eq } from "drizzle-orm";

const TELEGRAM_SECRET = "WebAppData";

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export function verifyTelegramInitData(initData: string): { valid: boolean; user?: TelegramUser; startParam?: string } {
  const botToken = env.telegramBotToken;
  if (!botToken) {
    // In development without token, accept any initData for testing
    try {
      const params = new URLSearchParams(initData);
      const userRaw = params.get("user");
      const startParam = params.get("start_param") ?? undefined;
      if (userRaw) {
        return { valid: true, user: JSON.parse(decodeURIComponent(userRaw)), startParam };
      }
    } catch {}
    return { valid: false };
  }

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return { valid: false };
    params.delete("hash");

    const pairs: string[] = [];
    for (const [key, value] of params.entries()) {
      pairs.push(`${key}=${value}`);
    }
    pairs.sort();
    const dataCheckString = pairs.join("\n");

    const secretKey = createHmac("sha256", TELEGRAM_SECRET).update(botToken).digest();
    const computedHash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

    if (computedHash.length !== hash.length) return { valid: false };
    const compBuf = Buffer.from(computedHash, "hex");
    const hashBuf = Buffer.from(hash, "hex");
    if (compBuf.length !== hashBuf.length) return { valid: false };

    const valid = timingSafeEqual(compBuf, hashBuf);
    if (!valid) return { valid: false };

    const userRaw = params.get("user");
    const startParam = params.get("start_param") ?? undefined;
    if (userRaw) {
      return { valid: true, user: JSON.parse(decodeURIComponent(userRaw)), startParam };
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}

const telegramJwtSecret = () => {
  // Derive a secret from appSecret for Telegram sessions
  return createHmac("sha256", env.appSecret).update("telegram_jwt_secret").digest();
};

export async function signTelegramSession(userId: number) {
  const secret = telegramJwtSecret();
  return new jose.SignJWT({ telegramUserId: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .setIssuedAt()
    .sign(secret);
}

export async function verifyTelegramSession(token: string): Promise<number | null> {
  try {
    const secret = telegramJwtSecret();
    const { payload } = await jose.jwtVerify(token, secret, { clockTolerance: 60 });
    return (payload.telegramUserId as number) ?? null;
  } catch {
    return null;
  }
}

export async function findOrCreateTelegramUser(tgUser: TelegramUser) {
  const db = getDb();
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.telegramId, tgUser.id))
    .limit(1);

  if (existing.length > 0) {
    const user = existing[0];
    await db
      .update(users)
      .set({
        name: tgUser.first_name + (tgUser.last_name ? ` ${tgUser.last_name}` : ""),
        username: tgUser.username ?? user.username,
        avatar: tgUser.photo_url ?? user.avatar,
        lastSignInAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));
    return { ...user, name: tgUser.first_name + (tgUser.last_name ? ` ${tgUser.last_name}` : ""), avatar: tgUser.photo_url ?? user.avatar };
  }

  await db.insert(users).values({
    telegramId: tgUser.id,
    username: tgUser.username,
    name: tgUser.first_name + (tgUser.last_name ? ` ${tgUser.last_name}` : ""),
    avatar: tgUser.photo_url,
    role: "user",
    lastSignInAt: new Date(),
  });

  const rows = await db.select().from(users).where(eq(users.telegramId, tgUser.id)).limit(1);
  return rows[0];
}
