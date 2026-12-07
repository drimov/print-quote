import { isNotFound } from "@tanstack/react-router"
import { describe, expect, it } from "vite-plus/test"

import { assertDev } from "@/lib/dev-only"

describe("assertDev", () => {
  it("throws notFound outside dev (production)", () => {
    let thrown: unknown
    try {
      assertDev(false)
    } catch (error) {
      thrown = error
    }
    expect(isNotFound(thrown)).toBe(true)
  })

  it("lets the route load in dev", () => {
    expect(() => assertDev(true)).not.toThrow()
  })
})
