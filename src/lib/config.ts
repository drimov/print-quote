import { Config, Effect } from "effect"

// The one declaration of each required variable: the server reads it from here
// and checks it at startup, so a new one cannot be added to only one place.
export const databaseUrl = Config.Redacted("DATABASE_URL")

// The variables the server cannot run without. Configuration fails closed: a
// missing one stops the server at startup, not on the first request.
export const assertRequiredConfig = Config.all([databaseUrl]).pipe(
  Effect.asVoid
)
