// `vp run db:seed`: fills the development database (DATABASE_URL) with sample data.
// Run by Node directly, hence the relative imports.
import { openDatabase } from "./database.ts"
import { settings, spools } from "./schema.ts"
import { fixedCostsSeed } from "./settings.seed.ts"
import { spoolsSeed } from "./spool.seed.ts"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required")

const db = openDatabase(url)
await db
  .insert(settings)
  .values({ id: 1, ...fixedCostsSeed })
  .onConflictDoUpdate({ target: settings.id, set: fixedCostsSeed })
// Spools have no natural key: they are seeded only into an empty stock.
if ((await db.select({ id: spools.id }).from(spools).limit(1)).length === 0)
  await db.insert(spools).values(spoolsSeed)
await db.$client.end()
