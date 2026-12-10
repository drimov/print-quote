// `vp run db:migrate:online`: applies the generated migrations (drizzle/) to
// the database of DATABASE_URL, read from .env: the showcase's online
// database. Run by `vpx`, which resolves the `@/` paths. Locally,
// `vp run db:migrate` (drizzle-kit) does the same from .env.local.
import { migrate } from "drizzle-orm/node-postgres/migrator"

import { openDatabase } from "@/data/database"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required")
const db = openDatabase(url)
try {
  await migrate(db, { migrationsFolder: "drizzle" })
} finally {
  await db.$client.end()
}
