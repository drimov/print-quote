import { Cause, Exit } from "effect"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { failOnMissingConfig } from "@/server/fail-on-missing-config"

afterEach(() => vi.restoreAllMocks())

describe("failOnMissingConfig", () => {
  it("logs the cause and exits with 1 on failure", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const exitFn = vi.fn()
    failOnMissingConfig(Exit.failCause(Cause.fail("missing")), exitFn)
    expect(error).toHaveBeenCalledOnce()
    expect(exitFn).toHaveBeenCalledWith(1)
  })

  it("does nothing on success", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const exitFn = vi.fn()
    failOnMissingConfig(Exit.void, exitFn)
    expect(error).not.toHaveBeenCalled()
    expect(exitFn).not.toHaveBeenCalled()
  })
})
