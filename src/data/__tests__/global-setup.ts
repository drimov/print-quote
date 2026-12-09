import { migrate } from "drizzle-orm/node-postgres/migrator"

import { openDatabase } from "@/data/database"

// Migrates the test database once, before any contract test file starts.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  const db = openDatabase(url)
  try {
    await migrate(db, { migrationsFolder: "drizzle" })
  } finally {
    await db.$client.end()
  }
}
