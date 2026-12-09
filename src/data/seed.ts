// `vp run db:seed`: fills the development database (DATABASE_URL) with sample data.
// Run by Node directly, hence the relative imports.
import { clientsSeed } from "./clients.seed.ts"
import { openDatabase } from "./database.ts"
import { printersSeed, wearPartsSeed } from "./printers.seed.ts"
import { clients, printers, settings, spools, wearParts } from "./schema.ts"
import {
  fixedCostsSeed,
  productionCostsSeed,
  quoteSettingsSeed
} from "./settings.seed.ts"
import { spoolsSeed } from "./spool.seed.ts"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required")

const settingsSeed = {
  ...fixedCostsSeed,
  ...productionCostsSeed,
  ...quoteSettingsSeed
}
const db = openDatabase(url)
await db
  .insert(settings)
  .values({ id: 1, ...settingsSeed })
  .onConflictDoUpdate({ target: settings.id, set: settingsSeed })
// The clients only into an empty table: a second run adds no duplicate.
if ((await db.$count(clients)) === 0)
  await db.insert(clients).values(clientsSeed)
// Printers have no natural key: they are seeded only into an empty table,
// with their wear parts.
if (
  (await db.select({ id: printers.id }).from(printers).limit(1)).length === 0
) {
  const added = await db
    .insert(printers)
    .values(printersSeed)
    .returning({ id: printers.id, model: printers.model })
  await db
    .insert(wearParts)
    .values(
      added.flatMap(({ id, model }) =>
        (wearPartsSeed[model] ?? []).map((part) => ({ ...part, printerId: id }))
      )
    )
}
// Spools have no natural key: they are seeded only into an empty stock.
if ((await db.select({ id: spools.id }).from(spools).limit(1)).length === 0)
  await db.insert(spools).values(spoolsSeed)
await db.$client.end()
