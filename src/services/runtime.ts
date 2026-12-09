import { Effect, ManagedRuntime } from "effect"

import type { Database } from "@/data/database"
import { databaseLayer } from "@/data/database"

// The layers of the app, provided once for every server function.
const runtime = ManagedRuntime.make(databaseLayer)

// Runs an effect for a server function. A defect (database, bug) stays in the
// server log; the browser only gets a generic message.
export function run<A>(effect: Effect.Effect<A, never, Database>): Promise<A> {
  return runtime.runPromise(
    effect.pipe(
      Effect.catchDefect((defect) =>
        Effect.logError("Unexpected error", defect).pipe(
          Effect.andThen(
            Effect.fail(new Error("Une erreur inattendue est survenue."))
          )
        )
      )
    )
  )
}
