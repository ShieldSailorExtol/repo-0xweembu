import mysql from "mysql2/promise";
import { SignJWT } from "jose";
import { createHmac } from "crypto";

const APP_SECRET = process.env.APP_SECRET || "izlom_local_dev_secret_fixed_key_123456";
const TG_ID = 999001;
const NAME = "Test Admin";
const USERNAME = "test_admin";

const conn = await mysql.createConnection({ host: "localhost", user: "root", database: "izlom", multipleStatements: true });

// upsert user
const [rows] = await conn.execute("SELECT id, role FROM users WHERE telegramId = ?", [TG_ID]);
let userId;
if (rows.length === 0) {
  const [res] = await conn.execute(
    "INSERT INTO users (telegramId, username, name, role, lastSignInAt) VALUES (?,?,?,?, now())",
    [TG_ID, USERNAME, NAME, "admin"],
  );
  userId = res.insertId;
  console.log("created user", userId);
} else {
  userId = rows[0].id;
  await conn.execute("UPDATE users SET role='admin' WHERE id=?", [userId]);
  console.log("existing user", userId);
}

// upsert gamestate with balances
const [gs] = await conn.execute("SELECT id FROM gamestates WHERE userId=?", [userId]);
if (gs.length === 0) {
  await conn.execute(
    "INSERT INTO gamestates (userId, stars, iz, izp, level, experience) VALUES (?,?,?,?,?,?)",
    [userId, 5000, 5000000, 2000, 25, 0],
  );
  console.log("created gamestate");
} else {
  await conn.execute("UPDATE gamestates SET stars=5000, iz=5000000, izp=2000, level=25 WHERE userId=?", [userId]);
  console.log("updated gamestate");
}

// sign telegram session token (mirrors api/telegram/auth.ts)
const secret = createHmac("sha256", APP_SECRET).update("telegram_jwt_secret").digest();
const token = await new SignJWT({ telegramUserId: TG_ID })
  .setProtectedHeader({ alg: "HS256" })
  .setExpirationTime("7d")
  .setIssuedAt()
  .sign(secret);

console.log("TOKEN=" + token);
await conn.end();
