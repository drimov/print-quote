import { Effect } from "effect"

// What a server function sends back when its service can fail with a business
// error: the value, or the error's tag, which the screen turns into its label.
export type Result<A, Tag extends string> =
  | { ok: true; value: A }
  | { ok: false; error: Tag }

export const toResult = <A, E extends { readonly _tag: string }, R>(
  effect: Effect.Effect<A, E, R>
): Effect.Effect<Result<A, E["_tag"]>, never, R> =>
  effect.pipe(
    Effect.match({
      onFailure: (error): Result<A, E["_tag"]> => ({
        ok: false,
        error: error._tag
      }),
      onSuccess: (value): Result<A, E["_tag"]> => ({ ok: true, value })
    })
  )
