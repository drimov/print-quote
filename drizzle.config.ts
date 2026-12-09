import { existsSync } from "node:fs"

import { defineConfig } from "drizzle-kit"

// The connection string lives in .env.local (see .env.example), never in versioned files.
if (existsSync(".env.local")) process.loadEnvFile(".env.local")

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/data/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" }
})
