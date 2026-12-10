import { getTableName, is, sql } from "drizzle-orm"
import { PgTable } from "drizzle-orm/pg-core"
import { DateTime, Effect, Layer } from "effect"
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test"

import { Database, openDatabase, type Db } from "@/data/database"
import { assertResettable, resetDatabase, reseedDatabase } from "@/data/reset"
import * as schema from "@/data/schema"
import { idOf, quoteScenarios, seedDatabase } from "@/data/seed"
import { quoteSettingsSeed } from "@/data/settings.seed"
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

describe("reseed", () => {
  it("leaves the database as it was when the seed fails midway", async () => {
    await resetDatabase(db)
    await seedDatabase(db)
    const before = await rowCounts()

    await expect(
      reseedDatabase(db, async (tx) => {
        await seedDatabase(tx)
        throw new Error("seed failed")
      })
    ).rejects.toThrow("seed failed")

    expect(await rowCounts()).toEqual(before)
  })
})

describe("reset guard", () => {
  const test = "postgres://u:p@localhost:5432/print_test"

  it("refuses the test database under another spelling of its host", () => {
    expect(() =>
      assertResettable("postgres://u:p@127.0.0.1/print_test", test)
    ).toThrow("test database")
  })

  it("refuses the test database behind the IPv6 loopback", () => {
    expect(() =>
      assertResettable("postgres://u:p@[::1]:5432/print_test", test)
    ).toThrow("test database")
  })

  it("accepts a database behind the IPv6 loopback", () => {
    expect(() =>
      assertResettable("postgres://u:p@[::1]:5432/print_dev", test)
    ).not.toThrow()
  })

  it("accepts another database of the same server", () => {
    expect(() =>
      assertResettable("postgres://u:p@localhost:5432/print_dev", test)
    ).not.toThrow()
  })

  it("accepts the same name on another port", () => {
    expect(() =>
      assertResettable("postgres://u:p@localhost:5433/print_test", test)
    ).not.toThrow()
  })

  it("refuses a database that is not local", () => {
    expect(() =>
      assertResettable("postgres://u:p@db.example.com:5432/print_dev", test)
    ).toThrow("not a local database")
  })

  const neon = "postgres://u:p@ep-cool-1.eu-central-1.aws.neon.tech/neondb"

  it("accepts the remote database whose host is the one allowed", () => {
    expect(() =>
      assertResettable(neon, test, "ep-cool-1.eu-central-1.aws.neon.tech")
    ).not.toThrow()
  })

  it("refuses a remote database when another host is allowed", () => {
    expect(() =>
      assertResettable(neon, test, "ep-other-2.eu-central-1.aws.neon.tech")
    ).toThrow("not a local database")
  })

  it("refuses a host or hostaddr parameter that overrides the URL's host", () => {
    expect(() =>
      assertResettable(
        "postgres://u:p@localhost/print_dev?host=db.example.com",
        test
      )
    ).toThrow("reset refused")
    expect(() =>
      assertResettable(
        "postgres://u:p@localhost/print_dev?hostaddr=10.0.0.1",
        test
      )
    ).toThrow("reset refused")
  })

  it("normalizes the allowed host: case and surrounding spaces", () => {
    expect(() =>
      assertResettable(neon, test, " EP-Cool-1.EU-central-1.aws.neon.tech ")
    ).not.toThrow()
  })

  it("refuses the allowed remote host when it is also the test database", () => {
    expect(() =>
      assertResettable(
        neon,
        "postgres://u:p@ep-cool-1.eu-central-1.aws.neon.tech/neondb",
        "ep-cool-1.eu-central-1.aws.neon.tech"
      )
    ).toThrow("test database")
  })

  it("refuses a remote database when the allowed host is empty", () => {
    expect(() => assertResettable(neon, test, "")).toThrow(
      "not a local database"
    )
  })
})

describe("seed moments", () => {
  it("keeps the quotes of today in the current month just after midnight on the 1st", () => {
    const { timeZone } = quoteSettingsSeed
    const monthStart = DateTime.startOf(
      DateTime.makeZonedUnsafe(new Date("2026-03-15T12:00:00Z"), { timeZone }),
      "month"
    )
    const now = DateTime.toDateUtc(DateTime.add(monthStart, { minutes: 5 }))

    const decided = quoteScenarios(now).flatMap((scenario) =>
      scenario.decided &&
      scenario.createdAt > new Date(now.getTime() - 3600e3 * 3)
        ? [scenario.decided.at]
        : []
    )
    expect(decided.length).toBeGreaterThan(0)
    for (const at of decided)
      expect(at.getTime()).toBeGreaterThanOrEqual(
        DateTime.toEpochMillis(monthStart)
      )
  })
})

describe("seed names", () => {
  it("names the missing entry instead of falling back to id 0", () => {
    expect(idOf({ orange: 3 }, "orange", "spool")).toBe(3)
    expect(() => idOf({ orange: 3 }, "ornage", "spool")).toThrow(
      'The seed has no spool "ornage"'
    )
  })
})
