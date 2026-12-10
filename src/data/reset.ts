// `vp run db:reset`: empties the database of DATABASE_URL, then seeds it
// again; `vp run db:empty` (`--empty`) only empties it. Run by `vpx`,
// which resolves the `@/` paths.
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

// Empties then seeds in one transaction: a seed that fails midway leaves the
// database as it was, never emptied and half filled.
export async function reseedDatabase(db: Db, seed = seedDatabase) {
  await db.transaction(async (tx) => {
    // A transaction offers the same queries as the database.
    const inTransaction = tx as unknown as Db
    await resetDatabase(inTransaction)
    await seed(inTransaction)
  })
}

// Every spelling of this machine; the URL parser keeps the brackets of an
// IPv6 host ("[::1]").
const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"])
const local = "localhost"

// Host, port and database of a connection string; every spelling of this
// machine becomes "localhost", so they compare equal.
function target(url: string) {
  const { hostname, port, pathname, searchParams } = new URL(url)
  // pg lets these parameters override the URL's host: the guard would check
  // one machine and the reset would hit another.
  if (searchParams.has("host") || searchParams.has("hostaddr"))
    throw new Error("DATABASE_URL must not set host or hostaddr: reset refused")
  const host = localHosts.has(hostname) ? local : hostname
  return { host, port: port || "5432", database: pathname }
}

// The reset only runs on a local database that is not the tests' one, or on
// the one remote host allowed by name (ALLOW_REMOTE_RESET): the showcase's
// online database, never another by mistake.
export function assertResettable(
  url: string,
  testUrl?: string,
  allowedRemoteHost?: string
) {
  const { host, port, database } = target(url)
  // The URL parser lowercases the host: the allowed one is compared the same.
  const allowed = allowedRemoteHost?.trim().toLowerCase()
  if (host !== local && (!allowed || host !== allowed))
    throw new Error(
      `DATABASE_URL is not a local database (${host}): reset refused`
    )
  if (testUrl) {
    const test = target(testUrl)
    if (test.host === host && test.port === port && test.database === database)
      throw new Error("DATABASE_URL is the test database: reset refused")
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL is required")
  // The tests empty their own database: the reset never targets it.
  assertResettable(
    url,
    process.env.TEST_DATABASE_URL,
    process.env.ALLOW_REMOTE_RESET
  )
  const db = openDatabase(url)
  try {
    if (process.argv.includes("--empty")) await resetDatabase(db)
    else await reseedDatabase(db)
  } finally {
    await db.$client.end()
  }
}
