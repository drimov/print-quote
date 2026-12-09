// `vp run db:seed`: fills the development database (DATABASE_URL) with sample data.
// Run by Node directly, hence the relative imports.
import { openDatabase } from "./database.ts"
import { settings } from "./schema.ts"
import { fixedCostsSeed } from "./settings.seed.ts"

const db = openDatabase(process.env.DATABASE_URL ?? "")
await db
  .insert(settings)
  .values({ id: 1, ...fixedCostsSeed })
  .onConflictDoUpdate({ target: settings.id, set: fixedCostsSeed })
await db.$client.end()
