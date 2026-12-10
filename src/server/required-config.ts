import { Effect } from "effect"
import { definePlugin } from "nitro"

import { assertRequiredConfig } from "@/lib/config"
import { failOnMissingConfig } from "@/server/fail-on-missing-config"

// Runs when the server starts.
export default definePlugin(async () => {
  failOnMissingConfig(
    await Effect.runPromiseExit(assertRequiredConfig),
    (code) => process.exit(code)
  )
})
