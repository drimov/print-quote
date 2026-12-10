import { isNotFound } from "@tanstack/react-router"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { assertDev } from "@/lib/dev-only"
import { Route } from "@/routes/design-system"

const thrownBy = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    return error
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("assertDev", () => {
  it("throws notFound outside dev (production)", () => {
    expect(isNotFound(thrownBy(() => assertDev(false)))).toBe(true)
  })

  it("lets the route load in dev", () => {
    expect(() => assertDev(true)).not.toThrow()
  })

  it("defaults to import.meta.env.DEV: throws notFound in a production build", () => {
    vi.stubEnv("DEV", false)
    expect(isNotFound(thrownBy(() => assertDev()))).toBe(true)
  })

  it("defaults to import.meta.env.DEV: lets the route load in dev", () => {
    vi.stubEnv("DEV", true)
    expect(() => assertDev()).not.toThrow()
  })
})

describe("design-system route", () => {
  const beforeLoad = () =>
    (Route.options.beforeLoad as unknown as () => unknown)()

  it("is guarded by assertDev: notFound in production", () => {
    vi.stubEnv("DEV", false)
    expect(isNotFound(thrownBy(beforeLoad))).toBe(true)
  })

  it("is guarded by assertDev: loads in dev", () => {
    vi.stubEnv("DEV", true)
    expect(() => beforeLoad()).not.toThrow()
  })
})
