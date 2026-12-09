import { drizzle } from "drizzle-orm/node-postgres"
import { Context, Effect, Layer, Redacted } from "effect"
import { Pool } from "pg"

import { databaseUrl } from "@/lib/config"

export function openDatabase(url: string) {
  return drizzle({ client: new Pool({ connectionString: url }) })
}

export type Db = ReturnType<typeof openDatabase>

export class Database extends Context.Service<Database, Db>()("Database") {}

// The connection string comes from DATABASE_URL (.env.local in development).
export const databaseLayer = Layer.effect(
  Database,
  Effect.gen(function* () {
    const url = yield* databaseUrl
    return openDatabase(Redacted.value(url))
  })
)
