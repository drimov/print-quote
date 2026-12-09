import { Effect, Layer } from "effect"

import { Database, type Db } from "@/data/database"

// Runs a service on the in-memory fakes. The fakes keep the real signatures,
// so they ask for a Database they never use: a dummy one is provided.
export function runOnFakes<A>(effect: Effect.Effect<A, never, Database>) {
  return Effect.runPromise(
    Effect.provide(effect, Layer.succeed(Database, {} as Db))
  )
}
