import { getTableName, is, sql } from "drizzle-orm"
import { PgTable } from "drizzle-orm/pg-core"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test"

import { Database, openDatabase, type Db } from "@/data/database"
import { assertResettable, resetAndSeed, resetDatabase } from "@/data/reset"
import * as schema from "@/data/schema"
import { lookup, seedDatabase } from "@/data/seed"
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

describe("seed, right after midnight on the 1st", () => {
  it("keeps the quotes accepted this month in this month", async () => {
    // 00:10 on the 1st in Paris (UTC+1 in winter).
    const now = new Date("2026-02-28T23:10:00Z")
    await resetDatabase(db)
    await seedDatabase(db, now)

    const { dashboard } = await run(
      Effect.andThen(TestClock.setTime(now.getTime()), getDashboard).pipe(
        Effect.provide(TestClock.layer())
      )
    )
    expect(dashboard?.revenue.cents).toBeGreaterThan(0)
  })
})

describe("reset and seed", () => {
  it("rolls the reset back when the seed fails midway", async () => {
    await resetDatabase(db)
    await seedDatabase(db)
    const before = await rowCounts()

    await expect(
      resetAndSeed(db, async (tx) => {
        await seedDatabase(tx)
        throw new Error("seed failed")
      })
    ).rejects.toThrow("seed failed")

    expect(await rowCounts()).toEqual(before)
  })
})

describe("lookup", () => {
  it("names the missing row instead of a silent 0", () => {
    expect(lookup({ noir: 3 }, "noir", "spool")).toBe(3)
    expect(() => lookup({ noir: 3 }, "noire", "spool")).toThrow(
      'no spool "noire"'
    )
  })
})

describe("reset guard", () => {
  const test = "postgres://u:p@localhost:5432/print_test"

  it("refuses the test database under any spelling of the local host", () => {
    for (const url of [
      test,
      "postgres://u:p@127.0.0.1:5432/print_test",
      "postgres://u:p@localhost/print_test",
      "postgres://u:p@[::1]:5432/print_test"
    ])
      expect(() => assertResettable(url, test)).toThrow("test database")
  })

  it("accepts another database, or another port, of the local host", () => {
    expect(() =>
      assertResettable("postgres://u:p@127.0.0.1:5432/print_dev", test)
    ).not.toThrow()
    expect(() =>
      assertResettable("postgres://u:p@localhost:5433/print_test", test)
    ).not.toThrow()
  })

  it("refuses a host that is not local", () => {
    expect(() =>
      assertResettable("postgres://u:p@db.example.com:5432/print_dev", test)
    ).toThrow("not local")
  })
})
