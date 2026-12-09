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

// Empties then seeds in one transaction: a seed that fails midway rolls the
// reset back, the development database is never left empty or half filled.
export async function resetAndSeed(
  db: Db,
  seed: (db: Db) => Promise<void> = seedDatabase
) {
  await db.transaction(async (tx) => {
    // A transaction offers everything the seed uses of the database.
    const inTransaction = tx as unknown as Db
    await resetDatabase(inTransaction)
    await seed(inTransaction)
  })
}

const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"])

// Host (localhost and 127.0.0.1 are the same one), port and database name of
// a connection string.
function target(url: string) {
  const { hostname, port, pathname } = new URL(url)
  const host = localHosts.has(hostname) ? "localhost" : hostname
  return { host, port: port || "5432", database: pathname.slice(1) }
}

// The reset only runs against a local database, never the tests' one: the
// two URLs are compared by host, port and database, not as strings.
export function assertResettable(url: string, testUrl?: string) {
  const { host, port, database } = target(url)
  if (host !== "localhost")
    throw new Error(`DATABASE_URL host "${host}" is not local: reset refused`)
  if (testUrl) {
    const test = target(testUrl)
    if (host === test.host && port === test.port && database === test.database)
      throw new Error("DATABASE_URL is the test database: reset refused")
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL is required")
  assertResettable(url, process.env.TEST_DATABASE_URL)
  const db = openDatabase(url)
  try {
    await resetAndSeed(db)
  } finally {
    await db.$client.end()
  }
}
