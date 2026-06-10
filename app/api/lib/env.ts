import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name];
  if (!value && process.env.NODE_ENV === "production") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value ?? fallback ?? "";
}

export const env = {
  appId: required("APP_ID", "default"),
  appSecret: required("APP_SECRET", "default"),
  isProduction: process.env.NODE_ENV === "production",
  databaseUrl: required("DATABASE_URL", "mysql://localhost:3306/izlom"),
  kimiAuthUrl: required("KIMI_AUTH_URL", "https://kimi.moonshot.cn"),
  kimiOpenUrl: required("KIMI_OPEN_URL", "https://kimi.moonshot.cn"),
  ownerUnionId: process.env.OWNER_UNION_ID ?? "",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
};
