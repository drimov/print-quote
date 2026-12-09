import { Effect, Layer } from "effect"

import { Database, type Db } from "@/data/database"
import { toResult } from "@/services/result"

// Runs a service on the in-memory fakes. The fakes keep the real signatures,
// so they ask for a Database they never use: a dummy one is provided.
export function runOnFakes<A>(effect: Effect.Effect<A, never, Database>) {
  return Effect.runPromise(
    Effect.provide(effect, Layer.succeed(Database, {} as Db))
  )
}

// Same, for a service that can fail with a business error: the value or the
// error's tag, as its server function sends them.
export function runResultOnFakes<A, E extends { readonly _tag: string }>(
  effect: Effect.Effect<A, E, Database>
) {
  return runOnFakes(toResult(effect))
}
