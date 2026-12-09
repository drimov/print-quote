import { migrateDatabase } from "@/data/migrate"

// Migrates the test database once, before any contract test runs in parallel.
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("TEST_DATABASE_URL is required")
  await migrateDatabase(url)
}
