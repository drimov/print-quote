import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import {
  archivePrinter,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import type { Print } from "@/data/prints.repository"
import { resetPrintsFake } from "@/data/prints.repository.fake"
import {
  fakeQuoteRows,
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import {
  dashboardAt,
  dashboardPrinter,
  dashboardSettings,
  dashboardSpool,
  dashboardWearPart,
  decidedQuote,
  draftQuote,
  line,
  monthPrint,
  sentQuote
} from "@/services/__tests__/dashboard-fixtures"

vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)
vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)
vi.mock(
  "@/data/prints.repository",
  () => import("@/data/prints.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

// The dashboard is opened on 15 December 2026, in Paris.
const now = "2026-12-15T10:00:00Z"

const prints = (...rows: Print[]) =>
  resetPrintsFake(rows.map((print, index) => ({ ...print, id: index + 1 })))

let garage: number

beforeEach(async () => {
  resetQuotesFake()
  resetClientsFake()
  resetPrintsFake()
  resetPrintersFake()
  resetSpoolsFake([dashboardSpool()])
  resetSettingsFake(dashboardSettings())
  garage = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@example.fr",
      address: null
    })
  )
})

const workshopAt = async (moment = now) =>
  (await dashboardAt(moment)).dashboard?.workshop

const followedAt = async (moment = now) =>
  (await dashboardAt(moment)).dashboard?.quotesToFollow

describe("getDashboard, the workshop of the month", () => {
  it("sums the time and the filament of the month's prints, succeeded or failed, and counts the failed ones with their cost", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    prints(
      monthPrint("2026-12-02", { minutes: 125, grams: 95, costCents: 410 }),
      monthPrint("2026-12-03", {
        minutes: 60,
        grams: 40,
        failed: true,
        costCents: 180
      }),
      monthPrint("2026-12-14", {
        minutes: 30,
        grams: 20,
        failed: true,
        costCents: 132
      }),
      // November: not this month.
      monthPrint("2026-11-30", { minutes: 600, grams: 500, failed: true })
    )

    expect(await workshopAt()).toMatchObject({
      printMinutes: 215,
      filamentGrams: 155,
      failedPrints: 2,
      failedPrintsCostCents: 312
    })
  })

  it("takes the month of the prints in the settings' time zone", async () => {
    await decidedQuote(garage, "2026-11-01T10:00:00Z")
    prints(monthPrint("2026-12-01", { minutes: 90, grams: 30 }))
    // 30 November, 23:30 UTC: already December in Paris, still November in
    // New York.
    const moment = "2026-11-30T23:30:00Z"

    expect(await workshopAt(moment)).toMatchObject({
      printMinutes: 90,
      filamentGrams: 30
    })
    resetSettingsFake(dashboardSettings("America/New_York"))
    expect(await workshopAt(moment)).toMatchObject({
      printMinutes: 0,
      filamentGrams: 0
    })
  })

  it("counts the spools of the stock under their alert threshold, never an archived one", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    resetSpoolsFake([
      dashboardSpool(),
      dashboardSpool({ id: 2, colorName: "noir", netWeightGrams: 100 }),
      dashboardSpool({ id: 3, colorName: "blanc", netWeightGrams: 149 }),
      dashboardSpool({ id: 4, colorName: "gris", netWeightGrams: 150 }),
      dashboardSpool({
        id: 5,
        colorName: "rouge",
        netWeightGrams: 10,
        archivedAt: new Date("2026-12-01T10:00:00Z")
      })
    ])

    expect((await workshopAt())?.spoolsToRebuy).toBe(2)
  })

  it("counts a spool brought under its threshold by the prints", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    prints(monthPrint("2026-12-02", { grams: 900 }))

    expect((await workshopAt())?.spoolsToRebuy).toBe(1)
  })

  it("lists the wear parts at the end of their life or to change, of the printers in service, the fewest hours left first", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    resetPrintersFake(
      [
        dashboardPrinter("Voron 2.4 350"),
        dashboardPrinter("Prusa MK4"),
        dashboardPrinter("Ender 3 vendue")
      ],
      [
        dashboardWearPart(1, "Buse", 455, 480),
        dashboardWearPart(1, "Plateau PEI", 620, 1500),
        dashboardWearPart(2, "Courroies", 3010, 3000),
        dashboardWearPart(2, "Ventilateurs", 1800, 2000),
        dashboardWearPart(3, "Buse", 600, 480)
      ]
    )
    await run(archivePrinter(3, new Date("2026-12-01T10:00:00Z")))

    expect((await workshopAt())?.wornParts).toEqual([
      {
        printerModel: "Prusa MK4",
        partName: "Courroies",
        status: "toChange",
        remainingMinutes: -600
      },
      {
        printerModel: "Voron 2.4 350",
        partName: "Buse",
        status: "endOfLife",
        remainingMinutes: 1500
      },
      {
        printerModel: "Prusa MK4",
        partName: "Ventilateurs",
        status: "endOfLife",
        remainingMinutes: 12000
      }
    ])
  })
})

describe("getDashboard, the quotes to follow", () => {
  it("follows the drafts to send, then the sent quotes waiting for an answer, the closest end of validity first; never an accepted, declined or cancelled one", async () => {
    await decidedQuote(garage, "2026-12-01T10:00:00Z")
    await decidedQuote(garage, "2026-12-02T10:00:00Z", {
      decision: "declined"
    })
    await decidedQuote(garage, "2026-12-03T10:00:00Z", {
      status: "cancelled"
    })
    // Sent on 1 December, expires on 31 December.
    await sentQuote(garage, "2026-12-01", "2026-12-01T09:00:00Z", {
      lines: [line(2000, 50)]
    })
    // Sent on 20 November, expires on 20 December: in 5 days.
    await sentQuote(garage, "2026-11-20", "2026-11-20T15:00:00Z")
    await draftQuote(garage, "2026-12-12")
    await draftQuote(garage, "2026-11-28", { lines: [line(3000, 25)] })

    expect(await followedAt()).toEqual([
      {
        quoteNumber: "D-20261128-01",
        status: "draft",
        totalCents: 4000,
        sentOn: null,
        daysWithoutAnswer: null,
        expiresOn: null,
        shortSpools: []
      },
      {
        quoteNumber: "D-20261212-01",
        status: "draft",
        totalCents: 2000,
        sentOn: null,
        daysWithoutAnswer: null,
        expiresOn: null,
        shortSpools: []
      },
      {
        quoteNumber: "D-20261120-01",
        status: "sent",
        totalCents: 2000,
        sentOn: "2026-11-20",
        daysWithoutAnswer: 25,
        expiresOn: "2026-12-20",
        shortSpools: []
      },
      {
        quoteNumber: "D-20261201-02",
        status: "sent",
        totalCents: 4000,
        sentOn: "2026-12-01",
        daysWithoutAnswer: 14,
        expiresOn: null,
        shortSpools: []
      }
    ])
  })

  it("gives the end of validity of a sent quote 7 days or fewer before it, its last day included", async () => {
    await sentQuote(garage, "2026-11-15", "2026-11-15T10:00:00Z")
    await sentQuote(garage, "2026-11-22", "2026-11-22T10:00:00Z")
    await sentQuote(garage, "2026-11-23", "2026-11-23T10:00:00Z")

    expect(
      (await followedAt())?.map(({ quoteNumber, expiresOn }) => [
        quoteNumber,
        expiresOn
      ])
    ).toEqual([
      ["D-20261115-01", "2026-12-15"],
      ["D-20261122-01", "2026-12-22"],
      ["D-20261123-01", null]
    ])
  })

  it("takes the day a quote was sent in the settings' time zone", async () => {
    // 30 November, 23:30 UTC: 1 December in Paris.
    await sentQuote(garage, "2026-11-30", "2026-11-30T23:30:00Z")

    expect(await followedAt()).toMatchObject([
      { sentOn: "2026-12-01", daysWithoutAnswer: 14 }
    ])
  })

  it("shows the first 5 quotes to follow, and counts them all", async () => {
    for (const day of ["01", "02", "03", "04", "05", "06", "07"])
      await draftQuote(garage, `2026-12-${day}`)

    const { dashboard } = await dashboardAt(now)
    expect(dashboard?.quotesToFollow.map((quote) => quote.quoteNumber)).toEqual(
      [
        "D-20261201-01",
        "D-20261202-01",
        "D-20261203-01",
        "D-20261204-01",
        "D-20261205-01"
      ]
    )
    expect(dashboard?.quotesToFollowCount).toBe(7)
  })

  it("cancels a sent quote past its end of validity before reading: it is never followed", async () => {
    // Valid until 1 December.
    const expired = await sentQuote(
      garage,
      "2026-11-01",
      "2026-11-01T10:00:00Z"
    )
    await draftQuote(garage, "2026-12-10")

    expect((await followedAt())?.map((quote) => quote.quoteNumber)).toEqual([
      "D-20261210-01"
    ])
    expect(fakeQuoteRows().find((row) => row.id === expired)?.status).toBe(
      "cancelled"
    )
  })

  it("counts a sent quote without a sending time from its issue day", async () => {
    const id = await draftQuote(garage, "2026-12-05")
    setFakeQuoteStatus(id, "sent")

    expect(await followedAt()).toMatchObject([
      { sentOn: "2026-12-05", daysWithoutAnswer: 10 }
    ])
  })

  it("names the spools whose stock is short for a draft or a sent quote, never for an accepted one", async () => {
    // 1 500 g of the orange spool, which holds 1 000 g.
    const big = line(1000, 50)
    big.filamentHundredthsGrams = 150000
    await draftQuote(garage, "2026-12-10", { lines: [big] })
    await sentQuote(garage, "2026-12-11", "2026-12-11T10:00:00Z", {
      lines: [big]
    })
    await decidedQuote(garage, "2026-12-12T10:00:00Z", { lines: [big] })
    await draftQuote(garage, "2026-12-13")

    expect(
      (await followedAt())?.map(({ quoteNumber, shortSpools }) => [
        quoteNumber,
        shortSpools
      ])
    ).toEqual([
      ["D-20261210-01", ["PETG Prusament orange"]],
      ["D-20261213-01", []],
      ["D-20261211-01", ["PETG Prusament orange"]]
    ])
  })

  it("reads the reference of a line on its spool, even archived since", async () => {
    resetSpoolsFake([
      dashboardSpool({ archivedAt: new Date("2026-12-01T10:00:00Z") })
    ])
    await draftQuote(garage, "2026-12-10")

    expect(await followedAt()).toMatchObject([
      { shortSpools: ["PETG Prusament orange"] }
    ])
  })

  it("fails as a defect on a line whose spool is unknown", async () => {
    resetSpoolsFake()
    await draftQuote(garage, "2026-12-10")

    await expect(dashboardAt(now)).rejects.toThrow()
  })
})
