import { Effect } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  addPrinter,
  hourlyDepreciationCents,
  listPrinters,
  MissingLifetime
} from "@/services/printers.service"

vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const voron = {
  model: "Voron 2.4 350",
  purchasePriceCents: 165000,
  upgradesCents: 25000,
  resaleValueCents: 40000,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 10
}

beforeEach(() => resetPrintersFake())

describe("hourlyDepreciationCents", () => {
  it("spreads 1 650 € + 250 € − 400 € over 8 000 h as 0,19 € per hour", () => {
    expect(Effect.runSync(hourlyDepreciationCents(voron))).toEqual(19)
  })

  it("counts the minutes of the lifetime", () => {
    expect(
      Effect.runSync(
        hourlyDepreciationCents({
          ...voron,
          purchasePriceCents: 1000,
          upgradesCents: 0,
          resaleValueCents: 0,
          lifetimeMinutes: 30
        })
      )
    ).toEqual(2000)
  })

  it("fails with a typed MissingLifetime error without a lifetime", () => {
    const exit = Effect.runSyncExit(
      hourlyDepreciationCents({ ...voron, lifetimeMinutes: 0 })
    )

    expect(exit._tag).toBe("Failure")
    expect(JSON.stringify(exit)).toContain("MissingLifetime")
    expect(new MissingLifetime()._tag).toBe("MissingLifetime")
  })
})

describe("printers service", () => {
  it("has no printer before the first one is added", async () => {
    expect(await run(listPrinters)).toEqual([])
  })

  it("lists an added printer with its hourly depreciation", async () => {
    await run(addPrinter(voron))

    expect(await run(listPrinters)).toEqual([
      { id: 1, ...voron, hourlyDepreciationCents: 19 }
    ])
  })

  it("shows no hourly depreciation for a printer without a lifetime", async () => {
    resetPrintersFake([{ ...voron, lifetimeMinutes: 0 }])

    expect(await run(listPrinters)).toEqual([
      { id: 1, ...voron, lifetimeMinutes: 0, hourlyDepreciationCents: null }
    ])
  })
})
