import { Config, Effect } from "effect"

// The variables the server cannot run without. Configuration fails closed: a
// missing one stops the server at startup, not on the first request.
export const assertRequiredConfig = Config.all([
  Config.Redacted("DATABASE_URL")
]).pipe(Effect.asVoid)
