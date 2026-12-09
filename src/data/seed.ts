// `vp run db:seed`: fills the development database (DATABASE_URL) with sample data.
// Run by Node directly, hence the relative imports.
import { clientsSeed } from "./clients.seed.ts"
import { openDatabase } from "./database.ts"
import { clients, settings } from "./schema.ts"
import { fixedCostsSeed } from "./settings.seed.ts"

const url = process.env.DATABASE_URL
if (!url) throw new Error("DATABASE_URL is required")

const db = openDatabase(url)
await db
  .insert(settings)
  .values({ id: 1, ...fixedCostsSeed })
  .onConflictDoUpdate({ target: settings.id, set: fixedCostsSeed })
// The clients only into an empty table: a second run adds no duplicate.
if ((await db.$count(clients)) === 0)
  await db.insert(clients).values(clientsSeed)
await db.$client.end()
