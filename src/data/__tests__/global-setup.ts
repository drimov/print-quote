import { migrate } from "drizzle-orm/node-postgres/migrator"

import { openDatabase } from "@/data/database"

// Migrates the test database once, before any contract test file starts.
// Without TEST_DATABASE_URL nothing is migrated: only the contract tests need a database, and they fail on their own.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) return
  const db = openDatabase(url)
  try {
    await migrate(db, { migrationsFolder: "drizzle" })
  } finally {
    await db.$client.end()
  }
}
