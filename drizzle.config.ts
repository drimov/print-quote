import { existsSync } from "node:fs"

import { defineConfig } from "drizzle-kit"

// The connection string lives in .env.local (see .env.example), never in versioned files.
if (existsSync(".env.local")) process.loadEnvFile(".env.local")

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/data/schema.ts",
  out: "./drizzle",
  // Without DATABASE_URL, drizzle-kit has no credentials and refuses to connect.
  ...(process.env.DATABASE_URL
    ? { dbCredentials: { url: process.env.DATABASE_URL } }
    : {})
})
