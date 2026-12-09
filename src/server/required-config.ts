import { Effect } from "effect"
import { definePlugin } from "nitro"

import { assertRequiredConfig } from "@/lib/config"

// Runs when the server starts. Nitro only logs a failing plugin and keeps
// serving, so a missing variable is logged and the process exits.
export default definePlugin(async () => {
  const exit = await Effect.runPromiseExit(assertRequiredConfig)
  if (exit._tag === "Failure") {
    console.error("Missing configuration, server stopped.", exit.cause)
    process.exit(1)
  }
})
