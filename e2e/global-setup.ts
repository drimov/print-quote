import { execSync } from "node:child_process"

import { Pool } from "pg"

// Brings the test database to the latest migration and empties it before the run.
export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  execSync("vp run db:migrate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url }
  })
  const pool = new Pool({ connectionString: url })
  await pool.query(
    "truncate table prints, quote_lines, quotes, quote_day_counters, settings, clients, wear_part_replacements, wear_parts, printers, weighings, spools, products, sliced_files restart identity"
  )
  await pool.end()
}
