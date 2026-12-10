import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"

import { Database, type Db } from "@/data/database"
import { toResult } from "@/services/result"

// The moment the services run at, once frozen by a test file; the real time
// otherwise. A service given its own TestClock keeps it.
let frozenAt: number | undefined

// Freezes the clock of the services run on the fakes at this moment: a sent
// quote read later than its end of validity would be cancelled (story 28).
export function freezeFakesClock(moment: string) {
  frozenAt = Date.parse(moment)
}

const atFrozenTime = <A, R>(effect: Effect.Effect<A, never, R>) =>
  frozenAt === undefined
    ? effect
    : Effect.andThen(TestClock.setTime(frozenAt), effect).pipe(
        Effect.provide(TestClock.layer())
      )

// Runs a service on the in-memory fakes. The fakes keep the real signatures,
// so they ask for a Database they never use: a dummy one is provided.
export function runOnFakes<A>(effect: Effect.Effect<A, never, Database>) {
  return Effect.runPromise(
    Effect.provide(atFrozenTime(effect), Layer.succeed(Database, {} as Db))
  )
}

// Same, for a service that can fail with a business error: the value or the
// error's tag, as its server function sends them.
export function runResultOnFakes<A, E extends { readonly _tag: string }>(
  effect: Effect.Effect<A, E, Database>
) {
  return runOnFakes(toResult(effect))
}
