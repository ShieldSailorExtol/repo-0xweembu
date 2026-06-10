import { getDb } from "../api/queries/connection";
import { sql } from "drizzle-orm";

async function main() {
  const db = getDb();
  await db.execute(sql`DROP TABLE IF EXISTS casinoHistory`);
  await db.execute(sql`DROP TABLE IF EXISTS notifications`);
  await db.execute(sql`DROP TABLE IF EXISTS sportBets`);
  await db.execute(sql`DROP TABLE IF EXISTS sportEvents`);
  await db.execute(sql`DROP TABLE IF EXISTS userTasks`);
  await db.execute(sql`DROP TABLE IF EXISTS tasks`);
  await db.execute(sql`DROP TABLE IF EXISTS gameStates`);
  await db.execute(sql`DROP TABLE IF EXISTS users`);
  console.log("All tables dropped");
}

main().catch(console.error);
