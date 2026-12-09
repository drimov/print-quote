// `vp run db:seed`: fills the development database (DATABASE_URL) with sample data.
// Run by Node directly, hence the relative imports.
import { openDatabase } from "./database.ts"
import { settings } from "./schema.ts"
import { fixedCostsSeed, productionCostsSeed } from "./settings.seed.ts"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required")

const settingsSeed = { ...fixedCostsSeed, ...productionCostsSeed }
const db = openDatabase(url)
await db
  .insert(settings)
  .values({ id: 1, ...settingsSeed })
  .onConflictDoUpdate({ target: settings.id, set: settingsSeed })
await db.$client.end()
