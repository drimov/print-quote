import { eq } from "drizzle-orm"
import { Effect } from "effect"

import { Database } from "@/data/database"
import { settings } from "@/data/schema"

export type FixedCosts = Omit<typeof settings.$inferSelect, "id">

// The settings are one row, always id 1.
const settingsId = 1

export const getFixedCosts: Effect.Effect<
  FixedCosts | undefined,
  never,
  Database
> = Effect.gen(function* () {
  const db = yield* Database
  const rows = yield* Effect.promise(() =>
    db
      .select({
        rentCents: settings.rentCents,
        propertyTaxCents: settings.propertyTaxCents,
        chargesCents: settings.chargesCents,
        insuranceCents: settings.insuranceCents,
        softwareCents: settings.softwareCents,
        internetPhoneCents: settings.internetPhoneCents,
        equipmentCents: settings.equipmentCents,
        printMinutesPerMonth: settings.printMinutesPerMonth
      })
      .from(settings)
      .where(eq(settings.id, settingsId))
  )
  return rows[0]
})

// Writes only the fixed cost columns: the other groups of the row keep their values.
export const saveFixedCosts = (
  fixedCosts: FixedCosts
): Effect.Effect<void, never, Database> =>
  Effect.gen(function* () {
    const db = yield* Database
    yield* Effect.promise(() =>
      db
        .insert(settings)
        .values({ id: settingsId, ...fixedCosts })
        .onConflictDoUpdate({ target: settings.id, set: fixedCosts })
    )
  })
