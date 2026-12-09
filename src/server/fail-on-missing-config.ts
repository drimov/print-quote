import type { Exit } from "effect"

// Nitro only logs a failing plugin and keeps serving, so a missing variable is
// logged and the process exits.
export function failOnMissingConfig(
  exit: Exit.Exit<unknown, unknown>,
  exitFn: (code: number) => unknown
) {
  if (exit._tag === "Failure") {
    console.error("Missing configuration, server stopped.", exit.cause)
    exitFn(1)
  }
}
