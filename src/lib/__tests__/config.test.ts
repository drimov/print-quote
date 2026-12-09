import { ConfigProvider, Effect, Exit } from "effect"
import { describe, expect, it } from "vite-plus/test"

import { assertRequiredConfig } from "@/lib/config"

const check = (env: Record<string, string>) =>
  Effect.runPromiseExit(
    assertRequiredConfig.pipe(
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown(env)))
    )
  )

describe("assertRequiredConfig", () => {
  it("fails when DATABASE_URL is missing", async () => {
    expect(Exit.isFailure(await check({}))).toBe(true)
  })

  it("passes when DATABASE_URL is set", async () => {
    const exit = await check({ DATABASE_URL: "postgres://localhost/db" })
    expect(Exit.isSuccess(exit)).toBe(true)
  })
})
