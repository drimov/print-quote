import { Option } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fakeSpoolRows, resetSpoolsFake } from "@/data/spool.repository.fake"
import { addSpool, listSpools, pricePerKgCents } from "@/services/spool.service"

vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const petg = {
  material: "PETG",
  brand: "Prusament",
  colorName: "orange",
  color: "#ff7a1a",
  netWeightGrams: 1000,
  purchasePriceCents: 2999,
  alertThresholdGrams: 150
}

beforeEach(() => resetSpoolsFake())

describe("pricePerKgCents", () => {
  it("divides the purchase price by the net weight", () => {
    expect(pricePerKgCents(petg)).toEqual(Option.some(2999))
    expect(
      pricePerKgCents({ purchasePriceCents: 1890, netWeightGrams: 750 })
    ).toEqual(Option.some(2520))
  })

  it("has no price per kg without a net weight", () => {
    expect(
      pricePerKgCents({ purchasePriceCents: 1890, netWeightGrams: 0 })
    ).toEqual(Option.none())
  })
})

describe("addSpool", () => {
  it("weighs 1 000 g and alerts under 150 g when nothing is entered", async () => {
    const { material, brand, colorName, color, purchasePriceCents } = petg
    await run(
      addSpool({ material, brand, colorName, color, purchasePriceCents })
    )
    expect(fakeSpoolRows()).toEqual([{ id: 1, ...petg }])
  })

  it("keeps the entered weight and threshold", async () => {
    await run(
      addSpool({ ...petg, netWeightGrams: 750, alertThresholdGrams: 100 })
    )
    expect(fakeSpoolRows()).toEqual([
      { id: 1, ...petg, netWeightGrams: 750, alertThresholdGrams: 100 }
    ])
  })
})

describe("listSpools", () => {
  it("has no spool at first", async () => {
    expect(await run(listSpools)).toEqual([])
  })

  it("returns each spool ready to show: name, remaining weight and price per kg", async () => {
    await run(addSpool(petg))
    expect(await run(listSpools)).toEqual([
      {
        id: 1,
        ...petg,
        name: "PETG Prusament orange",
        remainingGrams: 1000,
        remainingPercent: 100,
        pricePerKgCents: 2999,
        belowThreshold: false
      }
    ])
  })

  it("sorts the spools by name, then by the order they were added", async () => {
    await run(addSpool({ ...petg, material: "PLA" }))
    await run(addSpool({ ...petg, brand: "Polymaker" }))
    await run(addSpool({ ...petg, material: "ABS" }))
    await run(addSpool({ ...petg, brand: "Polymaker" }))
    expect(
      (await run(listSpools)).map((spool) => [spool.id, spool.name])
    ).toEqual([
      [3, "ABS Prusament orange"],
      [2, "PETG Polymaker orange"],
      [4, "PETG Polymaker orange"],
      [1, "PLA Prusament orange"]
    ])
  })

  it("flags a spool under its alert threshold, not one at it", async () => {
    await run(addSpool({ ...petg, netWeightGrams: 100 }))
    await run(addSpool({ ...petg, netWeightGrams: 150, material: "PLA" }))
    expect(
      (await run(listSpools)).map((spool) => spool.belowThreshold)
    ).toEqual([true, false])
  })

  it("shows no price per kg nor remaining share for a spool without weight", async () => {
    resetSpoolsFake([{ id: 7, ...petg, netWeightGrams: 0 }])
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({ pricePerKgCents: null, remainingPercent: 0 })
  })
})
