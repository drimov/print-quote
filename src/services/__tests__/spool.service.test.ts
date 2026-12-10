import { Effect, Option } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { Print } from "@/data/prints.repository"
import { resetPrintsFake } from "@/data/prints.repository.fake"
import {
  fakeSpoolRows,
  fakeWeighingRows,
  resetSpoolsFake
} from "@/data/spool.repository.fake"
import {
  addSpool,
  archiveSpool,
  filamentReference,
  listArchivedSpools,
  listSpools,
  pricePerKgCents,
  restoreSpool,
  updateSpool,
  weighSpool
} from "@/services/spool.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import {
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"

const petg = {
  material: "PETG",
  brand: "Prusament",
  colorName: "orange",
  color: "#ff7a1a",
  netWeightGrams: 1000,
  purchasePriceCents: 2999,
  alertThresholdGrams: 150
}

beforeEach(() => {
  resetSpoolsFake()
  resetPrintsFake()
})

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
    expect(fakeSpoolRows()).toEqual([
      { id: 1, ...petg, densityThousandths: null, archivedAt: null }
    ])
  })

  it("keeps the entered weight and threshold", async () => {
    await run(
      addSpool({ ...petg, netWeightGrams: 750, alertThresholdGrams: 100 })
    )
    expect(fakeSpoolRows()).toEqual([
      {
        id: 1,
        ...petg,
        netWeightGrams: 750,
        alertThresholdGrams: 100,
        densityThousandths: null,
        archivedAt: null
      }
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
        densityThousandths: null,
        name: "PETG Prusament orange",
        remainingGrams: 1000,
        remainingPercent: 100,
        pricePerKgCents: 2999,
        belowThreshold: false,
        emptySpoolGrams: null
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
    resetSpoolsFake([
      {
        id: 7,
        ...petg,
        netWeightGrams: 0,
        densityThousandths: null,
        archivedAt: null
      }
    ])
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({ pricePerKgCents: null, remainingPercent: 0 })
  })
})

describe("weighSpool", () => {
  it("keeps the weighing of the spool, with its empty spool weight", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 620, emptySpoolGrams: 210 })
    )
    expect(fakeWeighingRows()).toEqual([
      {
        id: 1,
        spoolId: 1,
        weighedGrams: 620,
        emptySpoolGrams: 210,
        weighedAt: expect.any(Date)
      }
    ])
  })

  it("dates the weighing by the application's clock, as a print", async () => {
    await run(addSpool(petg))
    await run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse("2026-12-02T10:00:00Z"))
        yield* weighSpool({
          spoolId: 1,
          weighedGrams: 620,
          emptySpoolGrams: 210
        })
      }).pipe(Effect.provide(TestClock.layer()))
    )
    expect(fakeWeighingRows()[0]?.weighedAt).toEqual(
      new Date("2026-12-02T10:00:00Z")
    )
  })
})

describe("listSpools after a weighing", () => {
  it("leaves 410 g after weighing 620 g with an empty spool of 210 g", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 620, emptySpoolGrams: 210 })
    )
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({
      remainingGrams: 410,
      remainingPercent: 41,
      belowThreshold: false
    })
  })

  it("asks the empty spool weight before the first weighing of a spool", async () => {
    await run(addSpool(petg))
    await run(addSpool({ ...petg, material: "PLA" }))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 620, emptySpoolGrams: 210 })
    )
    const spools = await run(listSpools)
    expect(spools.map((spool) => [spool.id, spool.emptySpoolGrams])).toEqual([
      [1, 210],
      [2, null]
    ])
  })

  it("takes the last weighing of the spool and keeps its empty spool weight", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 800, emptySpoolGrams: 210 })
    )
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 620, emptySpoolGrams: 200 })
    )
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({ remainingGrams: 420, emptySpoolGrams: 200 })
  })

  it("flags a spool under its alert threshold after a weighing", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 300, emptySpoolGrams: 210 })
    )
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({ remainingGrams: 90, belowThreshold: true })
  })

  it("keeps a remaining weight above the net weight, its share capped at 100 %", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 1300, emptySpoolGrams: 210 })
    )
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({ remainingGrams: 1090, remainingPercent: 100 })
  })
})

describe("updateSpool", () => {
  it("recalculates the price per kg from the new price", async () => {
    await run(addSpool(petg))
    expect(
      await runResult(updateSpool(1, { ...petg, purchasePriceCents: 3499 }))
    ).toEqual({ ok: true, value: undefined })
    const [spool] = await run(listSpools)
    expect(spool).toMatchObject({
      purchasePriceCents: 3499,
      pricePerKgCents: 3499
    })
  })

  it("weighs 1 000 g and alerts under 150 g when they are emptied", async () => {
    await run(
      addSpool({ ...petg, netWeightGrams: 750, alertThresholdGrams: 100 })
    )
    const { material, brand, colorName, color, purchasePriceCents } = petg
    await runResult(
      updateSpool(1, { material, brand, colorName, color, purchasePriceCents })
    )
    expect(fakeSpoolRows()).toEqual([
      { id: 1, ...petg, densityThousandths: null, archivedAt: null }
    ])
  })
})

describe("updateSpool of a spool out of the stock", () => {
  it("refuses an archived spool and leaves it unchanged", async () => {
    await run(addSpool(petg))
    await run(archiveSpool(1))
    expect(
      await runResult(updateSpool(1, { ...petg, purchasePriceCents: 3499 }))
    ).toEqual({ ok: false, error: "ArchivedSpool" })
    expect(fakeSpoolRows()[0]?.purchasePriceCents).toBe(2999)
  })

  it("dies on an unknown spool: the screen never sends one", async () => {
    await expect(runResult(updateSpool(9, petg))).rejects.toThrow("No spool 9")
  })
})

// Archives a spool on December 2, 2026.
function archiveOnDecember2(id: number) {
  return run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-02T10:00:00Z"))
      yield* archiveSpool(id)
    }).pipe(Effect.provide(TestClock.layer()))
  )
}

describe("empty spool", () => {
  it("stays in the stock while it is not archived", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 210, emptySpoolGrams: 210 })
    )
    expect(await run(listSpools)).toEqual([
      expect.objectContaining({ id: 1, remainingGrams: 0 })
    ])
    expect(await run(listArchivedSpools)).toEqual([])
  })
})

describe("archiveSpool", () => {
  it("takes the spool out of the stock and into the archives, archived today", async () => {
    await run(addSpool(petg))
    await run(addSpool({ ...petg, material: "PLA" }))
    await archiveOnDecember2(2)
    expect((await run(listSpools)).map((spool) => spool.id)).toEqual([1])
    expect(await run(listArchivedSpools)).toEqual([
      {
        id: 2,
        name: "PLA Prusament orange",
        archivedOn: "2 déc.",
        empty: false
      }
    ])
    expect(fakeSpoolRows()[1]?.archivedAt).toEqual(
      new Date("2026-12-02T10:00:00Z")
    )
  })

  it("shows the archiving day in the Europe/Paris time zone", async () => {
    await run(addSpool(petg))
    await run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse("2026-12-02T23:30:00Z"))
        yield* archiveSpool(1)
      }).pipe(Effect.provide(TestClock.layer()))
    )
    const [archived] = await run(listArchivedSpools)
    expect(archived?.archivedOn).toBe("3 déc.")
  })

  it("marks an archived spool empty when nothing remains on it", async () => {
    await run(addSpool(petg))
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 210, emptySpoolGrams: 210 })
    )
    await archiveOnDecember2(1)
    const [archived] = await run(listArchivedSpools)
    expect(archived?.empty).toBe(true)
  })
})

describe("archiveSpool of an unknown spool", () => {
  it("dies: the screen never sends one", async () => {
    await run(addSpool(petg))
    await expect(run(archiveSpool(9))).rejects.toThrow("No spool 9")
    expect(fakeSpoolRows()[0]?.archivedAt).toBeNull()
  })
})

describe("restoreSpool of an unknown spool", () => {
  it("dies: the screen never sends one", async () => {
    await expect(run(restoreSpool(9))).rejects.toThrow("No spool 9")
  })
})

describe("restoreSpool", () => {
  it("brings an archived spool back to the stock", async () => {
    await run(addSpool(petg))
    await archiveOnDecember2(1)
    await run(restoreSpool(1))
    expect(await run(listArchivedSpools)).toEqual([])
    expect((await run(listSpools)).map((spool) => spool.id)).toEqual([1])
  })
})

describe("filamentReference", () => {
  const orange = { ...petg, color: "#f2701d" }

  it("prices the reference at its last spool bought, its stock on all its spools", async () => {
    await run(addSpool(orange))
    await run(addSpool({ ...orange, purchasePriceCents: 4000 }))
    await run(
      addSpool({
        ...orange,
        material: " petg ",
        brand: "PRUSAMENT",
        color: "#F2701D",
        purchasePriceCents: 3500,
        netWeightGrams: 500
      })
    )
    await run(
      addSpool({ ...orange, color: "#1e66d0", purchasePriceCents: 9000 })
    )
    await run(
      addSpool({ ...orange, material: "PLA", purchasePriceCents: 9000 })
    )
    await run(
      weighSpool({ spoolId: 1, weighedGrams: 852, emptySpoolGrams: 210 })
    )
    const stock = await run(listSpools)

    expect(filamentReference(orange, stock)).toEqual({
      pricePerKgCents: 7000,
      remainingGrams: 642 + 1000 + 500
    })
  })

  it("leaves an archived spool out of the price and the stock", async () => {
    // No spool in stock: no price, no stock.
    expect(filamentReference(orange, await run(listSpools))).toEqual({
      pricePerKgCents: null,
      remainingGrams: 0
    })

    await run(addSpool(orange))
    await run(addSpool({ ...orange, purchasePriceCents: 4000 }))
    await archiveOnDecember2(2)
    const stock = await run(listSpools)

    expect(filamentReference(orange, stock)).toEqual({
      pricePerKgCents: 2999,
      remainingGrams: 1000
    })
  })
})

describe("listSpools after prints (story 31)", () => {
  // A print of this weight on spool 1, recorded at this moment.
  const print = (grams: number, recordedAt: string, spoolId = 1): Print => ({
    id: grams,
    quoteLineId: 1,
    spoolId,
    printedOn: recordedAt.slice(0, 10),
    grams,
    failed: false,
    minutes: 125,
    costCents: 300,
    recordedAt: new Date(recordedAt)
  })
  const spool = { ...petg, id: 1, densityThousandths: null, archivedAt: null }

  it("deducts every print, succeeded or failed, from the net weight of a spool never weighed", async () => {
    resetSpoolsFake([spool, { ...spool, id: 2, material: "PLA" }])
    resetPrintsFake([
      print(95, "2026-12-10T09:00:00Z"),
      { ...print(40, "2026-12-11T09:00:00Z"), failed: true },
      print(30, "2026-12-11T10:00:00Z", 2)
    ])

    const spools = await run(listSpools)
    expect(spools.map((each) => [each.id, each.remainingGrams])).toEqual([
      [1, 865],
      [2, 970]
    ])
  })

  it("deducts only the prints recorded after the last weighing", async () => {
    resetSpoolsFake(
      [spool],
      [
        {
          id: 1,
          spoolId: 1,
          weighedGrams: 620,
          emptySpoolGrams: 210,
          weighedAt: new Date("2026-12-10T12:00:00Z")
        }
      ]
    )
    resetPrintsFake([
      print(95, "2026-12-10T09:00:00Z"),
      print(60, "2026-12-11T09:00:00Z")
    ])

    const [weighed] = await run(listSpools)
    expect(weighed).toMatchObject({ remainingGrams: 350, remainingPercent: 35 })
  })

  it("flags a spool under its alert threshold once its prints are deducted", async () => {
    resetSpoolsFake([spool])
    resetPrintsFake([print(900, "2026-12-10T09:00:00Z")])

    const [printed] = await run(listSpools)
    expect(printed).toMatchObject({ remainingGrams: 100, belowThreshold: true })
  })

  it("marks an archived spool empty once its prints used it up", async () => {
    resetSpoolsFake([
      { ...spool, archivedAt: new Date("2026-12-12T09:00:00Z") }
    ])
    resetPrintsFake([print(1000, "2026-12-10T09:00:00Z")])

    const [archived] = await run(listArchivedSpools)
    expect(archived?.empty).toBe(true)
  })
})
