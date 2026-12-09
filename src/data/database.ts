import { drizzle } from "drizzle-orm/node-postgres"
import { Config, Context, Effect, Layer, Redacted } from "effect"
import { Pool } from "pg"

export function openDatabase(url: string) {
  return drizzle({ client: new Pool({ connectionString: url }) })
}

export type Db = ReturnType<typeof openDatabase>

export class Database extends Context.Service<Database, Db>()("Database") {}

// The connection string comes from DATABASE_URL (.env.local in development).
export const databaseLayer = Layer.effect(
  Database,
  Effect.gen(function* () {
    const url = yield* Config.Redacted("DATABASE_URL")
    return openDatabase(Redacted.value(url))
  })
)
