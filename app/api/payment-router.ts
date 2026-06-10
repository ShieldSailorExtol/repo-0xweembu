import { z } from "zod";
import { createRouter, telegramAuthQuery, adminQuery } from "./middleware";
import type { TrpcContext } from "./context";
import { findGameState, upsertGameState } from "./queries/game";
import { getDb } from "./queries/connection";
import { payments, promoCodes } from "@db/schema";
import { eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

function getUserId(ctx: TrpcContext) {
  const user = ctx.user ?? ctx.telegramUser;
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" });
  return user.id;
}

const YOOKASSA_SHOP_ID = process.env.YOOKASSA_SHOP_ID || "";
const YOOKASSA_SECRET_KEY = process.env.YOOKASSA_SECRET_KEY || "";
const YOOKASSA_API_URL = "https://api.yookassa.ru/v3";

function getPackages() {
  const base = [
    { izp: 20, rub: 8, label: " Starter" },
    { izp: 50, rub: 18, label: " Basic" },
    { izp: 100, rub: 32, label: " Plus" },
    { izp: 250, rub: 70, label: " Pro" },
    { izp: 500, rub: 120, label: " Mega" },
    { izp: 1000, rub: 200, label: " Ultra" },
    { izp: 2500, rub: 450, label: " Legend" },
  ];
  return base;
}

export const paymentRouter = createRouter({
  packages: telegramAuthQuery.query(async () => {
    return getPackages();
  }),

  create: telegramAuthQuery
    .input(
      z.object({
        izpAmount: z.number().min(20),
        promoCode: z.string().optional(),
        returnUrl: z.string().default("https://t.me/izlomc"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);
      const packages = getPackages();
      const pkg = packages.find((p) => p.izp === input.izpAmount);
      if (!pkg) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid package" });

      const finalRub = pkg.rub;
      let bonusPercent = 0;
      let promoCodeId: number | undefined;

      if (input.promoCode) {
        const db = getDb();
        const codeRows = await db
          .select()
          .from(promoCodes)
          .where(eq(sql`UPPER(${promoCodes.code})`, input.promoCode.toUpperCase()))
          .limit(1);

        if (codeRows.length > 0) {
          const code = codeRows[0];
          if (code.isActive && (code.maxUses === 0 || code.usesCount < code.maxUses)) {
            if (!code.expiresAt || new Date(code.expiresAt) > new Date()) {
              promoCodeId = code.id;
              if (code.discountType === "percent") {
                bonusPercent = code.discountValue;
              }
            }
          }
        }
      }

      if (!YOOKASSA_SHOP_ID || !YOOKASSA_SECRET_KEY) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Payment provider not configured" });
      }

      const idempotenceKey = `izp_${userId}_${Date.now()}`;
      const auth = Buffer.from(`${YOOKASSA_SHOP_ID}:${YOOKASSA_SECRET_KEY}`).toString("base64");

      const payload = {
        amount: { value: `${finalRub}.00`, currency: "RUB" },
        confirmation: { type: "redirect", return_url: input.returnUrl },
        capture: true,
        description: `Пополнение ${input.izpAmount} IZP`,
        metadata: { userId: String(userId), izpAmount: String(input.izpAmount), promoCode: input.promoCode || "" },
      };

      const res = await fetch(`${YOOKASSA_API_URL}/payments`, {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json", "Idempotence-Key": idempotenceKey },
        body: JSON.stringify(payload),
      });

      const data = await res.json() as any;
      if (!res.ok) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: data.description || "YooKassa error" });
      }

      const db = getDb();
      await db.insert(payments).values({
        userId,
        amountRub: finalRub,
        izpAmount: input.izpAmount,
        promoCodeId,
        bonusPercent,
        yookassaPaymentId: data.id,
        status: "pending",
      });

      return { ok: true, paymentId: data.id, payUrl: data.confirmation?.confirmation_url || "" };
    }),

  check: telegramAuthQuery
    .input(z.object({ paymentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const userId = getUserId(ctx);

      if (!YOOKASSA_SHOP_ID || !YOOKASSA_SECRET_KEY) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Payment provider not configured" });
      }

      const auth = Buffer.from(`${YOOKASSA_SHOP_ID}:${YOOKASSA_SECRET_KEY}`).toString("base64");
      const res = await fetch(`${YOOKASSA_API_URL}/payments/${input.paymentId}`, {
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      });

      const data = await res.json() as any;
      if (!res.ok) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: data.description || "YooKassa error" });
      }

      const isPaid = data.status === "succeeded";

      if (isPaid) {
        const db = getDb();
        const payRows = await db
          .select()
          .from(payments)
          .where(eq(payments.yookassaPaymentId, input.paymentId))
          .limit(1);

        if (payRows.length > 0 && payRows[0].status === "pending") {
          const pay = payRows[0];
          const totalIzp = Math.floor(pay.izpAmount * (1 + pay.bonusPercent / 100));

          await db
            .update(payments)
            .set({ status: "paid", paidAt: new Date() })
            .where(eq(payments.id, pay.id));

          const state = await findGameState(userId);
          if (state) {
            await upsertGameState(userId, { izp: state.izp + totalIzp });
          }

          if (pay.promoCodeId) {
            await db
              .update(promoCodes)
              .set({ usesCount: sql`${promoCodes.usesCount} + 1` })
              .where(eq(promoCodes.id, pay.promoCodeId));
          }

          return { ok: true, status: "paid", izpAdded: totalIzp };
        }
      }

      return { ok: true, status: data.status, izpAdded: 0 };
    }),

  myPayments: telegramAuthQuery.query(async ({ ctx }) => {
    const userId = getUserId(ctx);
    const db = getDb();
    return db.select().from(payments).where(eq(payments.userId, userId)).orderBy(sql`${payments.createdAt} DESC`).limit(20);
  }),

  // Admin
  adminList: adminQuery.query(async () => {
    const db = getDb();
    return db.select().from(payments).orderBy(sql`${payments.createdAt} DESC`).limit(100);
  }),
});
