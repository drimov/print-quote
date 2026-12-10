import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  fakeReplacementRows,
  fakeWearPartRows,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import {
  addPrinter,
  addWearPart,
  archivePrinter,
  deleteWearPart,
  hourlyDepreciationCents,
  hourlyWearCents,
  isNozzle,
  listArchivedPrinters,
  listPrinters,
  listQuotablePrinters,
  MissingLifetime,
  MissingWearPartLifetime,
  realLifetimeMinutes,
  replaceWearPart,
  restorePrinter,
  updatePrinter,
  updateWearPart,
  wearPartStatus
} from "@/services/printers.service"

vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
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

const hours = (count: number) => count * 60
const part = (name: string, euros: number, life: number, used: number) => ({
  name,
  priceCents: euros * 100,
  lifetimeMinutes: hours(life),
  usedMinutes: hours(used)
})
// The wear parts of the prototype's Voron.
const voronParts = [
  part("Buse", 12, 480, 455),
  part("Plateau PEI", 45, 1500, 620),
  part("Courroies", 30, 3000, 1840),
  part("Ventilateurs", 25, 2000, 1210),
  part("Hotend", 60, 4000, 2390)
]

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

describe("hourlyWearCents", () => {
  it("adds up price / lifetime of each part: 0,09 € per hour for the prototype's Voron", () => {
    expect(Effect.runSync(hourlyWearCents(voronParts))).toEqual(9)
  })

  it("rounds the sum once, not each part", () => {
    // 0,4 + 0,4 cent per hour: 1 cent together, 0 for each part on its own.
    const thin = { priceCents: 4, lifetimeMinutes: 600 }
    expect(Effect.runSync(hourlyWearCents([thin]))).toEqual(0)
    expect(Effect.runSync(hourlyWearCents([thin, thin]))).toEqual(1)
  })

  it("is 0 without any wear part", () => {
    expect(Effect.runSync(hourlyWearCents([]))).toEqual(0)
  })

  it("fails with a typed MissingWearPartLifetime error for a part without a lifetime", () => {
    const exit = Effect.runSyncExit(
      hourlyWearCents([
        voronParts[0]!,
        { ...voronParts[1]!, lifetimeMinutes: 0 }
      ])
    )

    expect(exit._tag).toBe("Failure")
    expect(JSON.stringify(exit)).toContain("MissingWearPartLifetime")
    expect(new MissingWearPartLifetime()._tag).toBe("MissingWearPartLifetime")
  })
})

describe("hourlyWearCents with the wear factor of the filament", () => {
  // A 15 € nozzle over 500 h (3 c/h) and a 45 € bed over 1 500 h (3 c/h).
  const parts = [part("Buse", 15, 500, 0), part("Plateau PEI", 45, 1500, 0)]

  it("multiplies the nozzle's share by a wear factor of 5, not the other parts'", () => {
    expect(Effect.runSync(hourlyWearCents(parts))).toEqual(6)
    expect(Effect.runSync(hourlyWearCents(parts, 500))).toEqual(18)
    // Nothing to multiply on a printer without a nozzle.
    expect(Effect.runSync(hourlyWearCents(parts.slice(1), 500))).toEqual(3)
  })

  it("counts a factor in hundredths, rounding the sum once", () => {
    // 3 × 1,2 + 3 = 6,6 c/h.
    expect(Effect.runSync(hourlyWearCents(parts, 120))).toEqual(7)
  })

  it("multiplies every nozzle, whatever its case", () => {
    const nozzles = [
      part("Buse", 15, 500, 0),
      part("buse acier trempé", 30, 1000, 0)
    ]
    expect(Effect.runSync(hourlyWearCents(nozzles, 200))).toEqual(12)
  })
})

describe("isNozzle", () => {
  it.each([
    ["Buse", true],
    ["Buse acier trempé", true],
    ["  buse 0,6 mm", true],
    ["Plateau PEI", false],
    ["Hotend", false],
    ["Embuse", false]
  ])("tells whether %s is the nozzle", (name, nozzle) => {
    expect(isNozzle({ name })).toBe(nozzle)
  })
})

describe("wearPartStatus", () => {
  it.each([
    ["far from its lifetime", 0, "ok"],
    ["just above 10 % of its lifetime left", 431, "ok"],
    ["10 % of its lifetime left", 432, "endOfLife"],
    ["444 h done out of 480 h", 444, "endOfLife"],
    ["one hour left", 479, "endOfLife"],
    ["its lifetime reached", 480, "toChange"],
    ["its lifetime passed", 500, "toChange"]
  ])("is %s → %s", (_case, used, status) => {
    expect(
      wearPartStatus({ lifetimeMinutes: hours(480), usedMinutes: hours(used) })
    ).toBe(status)
  })
})

describe("realLifetimeMinutes", () => {
  const counters = (...used: number[]) =>
    used.map((usedMinutes) => ({ usedMinutes }))

  it.each([
    ["no replacement", counters()],
    [
      "one replacement: its counter runs from the part's installation",
      counters(hours(500))
    ]
  ])("is null with %s", (_case, replacements) => {
    expect(realLifetimeMinutes(replacements)).toBeNull()
  })

  it("is the time printed between two replacements, from the second one on", () => {
    expect(realLifetimeMinutes(counters(hours(500), hours(300)))).toBe(
      hours(300)
    )
  })

  it("averages the times printed between replacements", () => {
    expect(
      realLifetimeMinutes(counters(hours(500), hours(300), hours(400)))
    ).toBe(hours(350))
  })

  it("leaves out a time of 0 h between two replacements: nothing was printed", () => {
    expect(realLifetimeMinutes(counters(hours(500), 0, hours(300)))).toBe(
      hours(300)
    )
    expect(realLifetimeMinutes(counters(hours(500), 0))).toBeNull()
  })

  it("rounds the average to the minute", () => {
    expect(realLifetimeMinutes(counters(hours(500), 100, 101))).toBe(101)
  })
})

describe("replacing a wear part", () => {
  const replacement = { replacedOn: "2026-12-09", priceCents: 1200 }

  it("notes the day, the price and the hours done, and restarts the counter from 0 h", async () => {
    resetPrintersFake(
      [voron],
      voronParts.map((wearPart) => ({ printerId: 1, ...wearPart }))
    )

    await run(replaceWearPart({ wearPartId: 1, ...replacement }))

    expect(fakeReplacementRows()).toEqual([
      {
        id: 1,
        wearPartId: 1,
        ...replacement,
        usedMinutes: hours(455),
        // The moment it was recorded (story 32).
        recordedAt: expect.any(Date)
      }
    ])
    const [printer] = await run(listPrinters)
    expect(printer?.wearParts[0]).toEqual({
      id: 1,
      printerId: 1,
      ...part("Buse", 12, 480, 0),
      shownLifetimeMinutes: hours(480),
      remainingMinutes: hours(480),
      status: "ok"
    })
  })

  it("shows the real average lifetime after several replacements, for the usage, the state and the hourly wear", async () => {
    resetPrintersFake(
      [voron],
      [
        { printerId: 1, ...part("Buse", 12, 480, 320) },
        ...voronParts
          .slice(1)
          .map((wearPart) => ({ printerId: 1, ...wearPart }))
      ],
      [hours(500), hours(300), hours(400)].map((usedMinutes) => ({
        wearPartId: 1,
        ...replacement,
        usedMinutes
      }))
    )

    const [printer] = await run(listPrinters)

    expect(printer?.wearParts[0]).toEqual({
      id: 1,
      printerId: 1,
      ...part("Buse", 12, 480, 320),
      shownLifetimeMinutes: hours(350),
      remainingMinutes: hours(30),
      status: "endOfLife"
    })
    // 12 € / 350 h + the other parts: 0,1018 € per hour.
    expect(printer?.hourlyWearCents).toBe(10)
  })

  it("keeps the lifetime entered for the parts without replacements", async () => {
    resetPrintersFake(
      [voron],
      voronParts.map((wearPart) => ({ printerId: 1, ...wearPart })),
      [hours(500), hours(300)].map((usedMinutes) => ({
        wearPartId: 2,
        ...replacement,
        usedMinutes
      }))
    )

    const [printer] = await run(listPrinters)

    expect(
      printer?.wearParts.map(({ shownLifetimeMinutes }) => shownLifetimeMinutes)
    ).toEqual([hours(480), hours(300), hours(3000), hours(2000), hours(4000)])
  })
})

describe("printers service", () => {
  it("has no printer before the first one is added", async () => {
    expect(await run(listPrinters)).toEqual([])
  })

  it("lists an added printer with its hourly depreciation", async () => {
    await run(addPrinter({ ...voron, wearParts: [] }))

    expect(await run(listPrinters)).toEqual([
      {
        id: 1,
        ...voron,
        hourlyDepreciationCents: 19,
        hourlyWearCents: 0,
        hourlyCostCents: 19,
        wearParts: []
      }
    ])
  })

  it("shows no hourly depreciation nor cost for a printer without a lifetime", async () => {
    resetPrintersFake([{ ...voron, lifetimeMinutes: 0 }])

    expect(await run(listPrinters)).toEqual([
      {
        id: 1,
        ...voron,
        lifetimeMinutes: 0,
        hourlyDepreciationCents: null,
        hourlyWearCents: 0,
        hourlyCostCents: null,
        wearParts: []
      }
    ])
  })

  it("adds a printer with the wear parts kept from the usual ones", async () => {
    await run(addPrinter({ ...voron, wearParts: voronParts.slice(0, 2) }))

    expect(fakeWearPartRows()).toEqual([
      { id: 1, printerId: 1, ...voronParts[0], addedAt: null },
      { id: 2, printerId: 1, ...voronParts[1], addedAt: null }
    ])
  })

  it("lists each printer with its wear parts, their state, its hourly wear and cost", async () => {
    resetPrintersFake(
      [voron, { ...voron, model: "Prusa MK4S" }],
      [
        ...voronParts.map((wearPart) => ({ printerId: 1, ...wearPart })),
        { printerId: 2, ...part("Buse", 15, 500, 520) }
      ]
    )

    const [first, second] = await run(listPrinters)

    expect(first?.hourlyWearCents).toBe(9)
    expect(first?.hourlyCostCents).toBe(28)
    expect(
      first?.wearParts.map(({ name, remainingMinutes, status }) => [
        name,
        remainingMinutes,
        status
      ])
    ).toEqual([
      ["Buse", hours(25), "endOfLife"],
      ["Plateau PEI", hours(880), "ok"],
      ["Courroies", hours(1160), "ok"],
      ["Ventilateurs", hours(790), "ok"],
      ["Hotend", hours(1610), "ok"]
    ])
    expect(second?.wearParts).toEqual([
      {
        id: 6,
        printerId: 2,
        ...part("Buse", 15, 500, 520),
        shownLifetimeMinutes: hours(500),
        remainingMinutes: hours(-20),
        status: "toChange"
      }
    ])
    expect(second?.hourlyWearCents).toBe(3)
  })

  it("shows no hourly wear nor cost when a wear part has no lifetime", async () => {
    resetPrintersFake([voron], [{ printerId: 1, ...part("Buse", 12, 0, 0) }])

    const [printer] = await run(listPrinters)

    expect(printer?.hourlyWearCents).toBeNull()
    expect(printer?.hourlyCostCents).toBeNull()
  })

  it("adds a wear part with 444 h done out of 480 h, close to its end of life", async () => {
    resetPrintersFake([voron])

    await run(addWearPart({ printerId: 1, ...part("Buse", 12, 480, 444) }))

    const [printer] = await run(listPrinters)
    expect(printer?.wearParts).toEqual([
      {
        id: 1,
        printerId: 1,
        ...part("Buse", 12, 480, 444),
        shownLifetimeMinutes: hours(480),
        remainingMinutes: hours(36),
        status: "endOfLife"
      }
    ])
  })

  it("dates a wear part added to a printer in service by the application's clock, as a print", async () => {
    resetPrintersFake([voron])

    await run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse("2026-12-10T10:00:00Z"))
        yield* addWearPart({ printerId: 1, ...part("Buse", 12, 480, 444) })
      }).pipe(Effect.provide(TestClock.layer()))
    )

    expect(fakeWearPartRows()[0]?.addedAt).toEqual(
      new Date("2026-12-10T10:00:00Z")
    )
  })

  it("updates a wear part", async () => {
    resetPrintersFake(
      [voron],
      voronParts.map((wearPart) => ({ printerId: 1, ...wearPart }))
    )

    await run(updateWearPart({ id: 1, ...part("Buse", 24, 480, 0) }))

    expect(fakeWearPartRows()[0]).toEqual({
      id: 1,
      printerId: 1,
      ...part("Buse", 24, 480, 0),
      addedAt: null
    })
  })

  it("deletes a wear part, and the hourly wear is computed again", async () => {
    resetPrintersFake(
      [voron],
      voronParts.map((wearPart) => ({ printerId: 1, ...wearPart }))
    )

    await run(deleteWearPart({ id: 1 }))

    const [printer] = await run(listPrinters)
    expect(printer?.wearParts.map(({ name }) => name)).toEqual([
      "Plateau PEI",
      "Courroies",
      "Ventilateurs",
      "Hotend"
    ])
    // 0,0925 − 0,025 = 0,0675 € per hour.
    expect(printer?.hourlyWearCents).toBe(7)
  })
})

// Archives a printer at this time, from the Effect clock.
function archiveAt(id: number, isoTime: string) {
  return run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(isoTime))
      yield* archivePrinter({ id })
    }).pipe(Effect.provide(TestClock.layer()))
  )
}

const prusa = { ...voron, model: "Prusa MK4S" }

describe("editing a printer", () => {
  it("saves a new purchase price: the hourly depreciation is computed again, the wear parts stay", async () => {
    resetPrintersFake(
      [voron],
      voronParts.map((wearPart) => ({ printerId: 1, ...wearPart }))
    )

    await run(updatePrinter({ id: 1, ...voron, purchasePriceCents: 205000 }))

    const [printer] = await run(listPrinters)
    // (2 050 € + 250 € − 400 €) / 8 000 h = 0,2375 € per hour.
    expect(printer?.purchasePriceCents).toBe(205000)
    expect(printer?.hourlyDepreciationCents).toBe(24)
    expect(printer?.hourlyCostCents).toBe(33)
    expect(printer?.wearParts).toHaveLength(voronParts.length)
  })
})

describe("archiving a printer", () => {
  it("takes it out of the list, into the archives, with the day from the clock", async () => {
    resetPrintersFake([voron, prusa])

    await archiveAt(1, "2026-09-03T08:00:00Z")

    expect((await run(listPrinters)).map(({ model }) => model)).toEqual([
      "Prusa MK4S"
    ])
    expect(await run(listArchivedPrinters)).toEqual([
      { id: 1, model: "Voron 2.4 350", archivedOn: "3 sept." }
    ])
  })

  it("shows the archiving day in the Europe/Paris time zone", async () => {
    resetPrintersFake([voron])

    await archiveAt(1, "2026-09-02T23:30:00Z")

    expect(await run(listArchivedPrinters)).toEqual([
      { id: 1, model: "Voron 2.4 350", archivedOn: "3 sept." }
    ])
  })

  it("lists the latest archived printer first", async () => {
    resetPrintersFake([voron, prusa])

    await archiveAt(2, "2026-09-01T08:00:00Z")
    await archiveAt(1, "2026-09-03T08:00:00Z")

    expect((await run(listArchivedPrinters)).map(({ model }) => model)).toEqual(
      ["Voron 2.4 350", "Prusa MK4S"]
    )
  })

  it("brings a restored printer back to the list", async () => {
    resetPrintersFake([voron, prusa])
    await archiveAt(1, "2026-09-03T08:00:00Z")

    await run(restorePrinter({ id: 1 }))

    expect((await run(listPrinters)).map(({ model }) => model)).toEqual([
      "Voron 2.4 350",
      "Prusa MK4S"
    ])
    expect(await run(listArchivedPrinters)).toEqual([])
  })
})

describe("listQuotablePrinters", () => {
  it("does not propose an archived printer for a new quote, until it is restored", async () => {
    resetPrintersFake([voron, prusa])
    await archiveAt(1, "2026-09-03T08:00:00Z")

    expect(await run(listQuotablePrinters)).toEqual([
      { id: 2, model: "Prusa MK4S" }
    ])

    await run(restorePrinter({ id: 1 }))

    expect(await run(listQuotablePrinters)).toEqual([
      { id: 1, model: "Voron 2.4 350" },
      { id: 2, model: "Prusa MK4S" }
    ])
  })
})
