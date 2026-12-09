// `vp run db:reset`: empties the development database (DATABASE_URL), then
// seeds it again. Run by `vpx`, which resolves the `@/` paths.
import { is, sql } from "drizzle-orm"
import { PgTable } from "drizzle-orm/pg-core"

import { openDatabase, type Db } from "@/data/database"
import * as schema from "@/data/schema"
import { seedDatabase } from "@/data/seed"

// Every table of the schema, read from it: a table added later is emptied
// too. Drizzle's migrations table lives outside the schema, so it is kept.
const tables = Object.values(schema).filter((value) => is(value, PgTable))

// Empties every table of the schema in one statement, their ids restarted;
// the schema itself and the migrations stay.
export async function resetDatabase(db: Db) {
  await db.execute(
    sql`truncate table ${sql.join(tables, sql`, `)} restart identity cascade`
  )
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL is required")
  // The tests empty their own database: the reset never targets it.
  if (url === process.env.TEST_DATABASE_URL)
    throw new Error("DATABASE_URL is the test database: reset refused")
  const db = openDatabase(url)
  try {
    await resetDatabase(db)
    await seedDatabase(db)
  } finally {
    await db.$client.end()
  }
}
