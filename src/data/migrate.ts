import { migrate } from "drizzle-orm/node-postgres/migrator"

import { openDatabase } from "@/data/database"

// Applies the migrations of drizzle/ to the database at `url`.
export async function migrateDatabase(url: string) {
  const db = openDatabase(url)
  try {
    await migrate(db, { migrationsFolder: "drizzle" })
  } finally {
    await db.$client.end()
  }
}
