import { getTableName, is, sql } from "drizzle-orm"
import { PgTable } from "drizzle-orm/pg-core"
import { Effect, Layer } from "effect"
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test"

import { Database, openDatabase, type Db } from "@/data/database"
import { resetDatabase } from "@/data/reset"
import * as schema from "@/data/schema"
import { seedDatabase } from "@/data/seed"
import { getDashboard } from "@/services/dashboard.service"
import { listProducts } from "@/services/products.service"
import { listQuotes } from "@/services/quotes.service"

// The test database (TEST_DATABASE_URL), migrated by the globalSetup. The seed
// fills every table: it is emptied again once done, for the other contracts.
let db: Db
beforeAll(() => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  db = openDatabase(url)
})
afterAll(async () => {
  await resetDatabase(db)
  await db.$client.end()
})

const run = <A, E>(effect: Effect.Effect<A, E, Database>) =>
  Effect.runPromise(Effect.provide(effect, Layer.succeed(Database, db)))

const tables = Object.values(schema).filter((value) => is(value, PgTable))

// The rows of each table of the schema, by table name.
const rowCounts = async () =>
  Object.fromEntries(
    await Promise.all(
      tables.map(async (table) => [getTableName(table), await db.$count(table)])
    )
  ) as Record<string, number>

describe("seed", () => {
  it("fills every screen, its amounts calculated by the services", async () => {
    await resetDatabase(db)
    await seedDatabase(db)

    const { quotesByTab } = await run(listQuotes)
    for (const status of [
      "draft",
      "sent",
      "accepted",
      "declined",
      "cancelled"
    ] as const)
      expect(quotesByTab[status].length, status).toBeGreaterThan(0)
    for (const quote of quotesByTab.all)
      expect(quote.totalCents).toBeGreaterThan(0)
    expect((await run(listProducts)).length).toBeGreaterThan(0)

    const { dashboard } = await run(getDashboard)
    expect(dashboard?.revenue.cents).toBeGreaterThan(0)
    expect(dashboard?.revenue.previousCents).toBeGreaterThan(0)
    expect(
      dashboard?.months.filter((month) => month.revenueCents > 0).length
    ).toBeGreaterThan(6)
    expect(dashboard?.workshop.printMinutes).toBeGreaterThan(0)
    expect(dashboard?.workshop.failedPrints).toBeGreaterThan(0)
    expect(dashboard?.workshop.spoolsToRebuy).toBeGreaterThan(0)
    expect(dashboard?.workshop.wornParts.length).toBeGreaterThan(0)
    const followed = dashboard?.quotesToFollow ?? []
    expect(followed.some((quote) => quote.status === "draft")).toBe(true)
    expect(followed.some((quote) => quote.expiresOn !== null)).toBe(true)
    expect(followed.some((quote) => quote.shortSpools.length > 0)).toBe(true)
  })

  it("seeds the same rows again after a reset: no duplicate", async () => {
    await resetDatabase(db)
    await seedDatabase(db)
    const first = await rowCounts()
    await resetDatabase(db)
    await seedDatabase(db)

    expect(await rowCounts()).toEqual(first)
  })
})

describe("reset", () => {
  it("empties every table of the schema, the migrations kept", async () => {
    await resetDatabase(db)
    await seedDatabase(db)

    await resetDatabase(db)

    for (const [table, rows] of Object.entries(await rowCounts()))
      expect(rows, table).toBe(0)
    const migrations = await db.execute<{ count: string }>(
      sql`select count(*) from drizzle.__drizzle_migrations`
    )
    expect(Number(migrations.rows[0]?.count)).toBeGreaterThan(0)
  })
})
