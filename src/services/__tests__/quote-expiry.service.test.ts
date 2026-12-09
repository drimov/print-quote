import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  fakeQuoteRows,
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  adjustQuote,
  createQuote,
  decideQuote,
  getQuote,
  listClientQuotes,
  listQuotes,
  reviseQuote
} from "@/services/quotes.service"

vi.mock(
  "@/data/quotes.repository",
  () => import("@/data/quotes.repository.fake")
)
vi.mock(
  "@/data/settings.repository",
  () => import("@/data/settings.repository.fake")
)
vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock(
  "@/data/clients.repository",
  () => import("@/data/clients.repository.fake")
)

import {
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

const number = "D-20261209-01"
// Created on 9 December 2026, valid 60 days: until 7 February 2027.
const validUntil = "2027-02-07"
// 8 February 2027 at noon in Paris: the day after its end of validity.
const dayAfter = "2027-02-08T11:00:00Z"
// 7 February 2027 at noon in Paris: its last day of validity.
const lastDay = "2027-02-07T11:00:00Z"

// Runs a service at this moment.
const at = <A, E, R>(moment: string, effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Date.parse(moment))
    return yield* effect
  }).pipe(Effect.provide(TestClock.layer()))

const openedAt = async (moment: string) => {
  const quote = await run(at(moment, getQuote(number)))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

const settings = (timeZone: string) => ({
  ...laborRatesExample,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone
})

let clientId: number

// A quote of 10 phone stands for Garage Moreau, created on 9 December 2026,
// then sent.
beforeEach(async () => {
  resetQuotesFake()
  resetSettingsFake(settings("Europe/Paris"))
  resetPrintersFake([
    {
      model: "Voron 2.4 350",
      purchasePriceCents: 160000,
      upgradesCents: 0,
      resaleValueCents: 0,
      lifetimeMinutes: 8000 * 60,
      powerWatts: 200,
      preheatMinutes: 0
    }
  ])
  resetSpoolsFake([
    {
      id: 1,
      material: "PETG",
      brand: "Prusament",
      colorName: "orange",
      color: "#f2701d",
      netWeightGrams: 1000,
      purchasePriceCents: 2500,
      alertThresholdGrams: 150,
      densityThousandths: null,
      archivedAt: null
    }
  ])
  resetSlicedFilesFake()
  resetClientsFake()
  clientId = await run(
    addClient({
      company: "Garage Moreau",
      contactLastName: null,
      contactFirstName: null,
      email: "contact@garage-moreau.fr",
      address: null
    })
  )
  const file = await run(
    addSlicedFile({ ...sampleValues, copies: 4, printSeconds: 7200 })
  )
  await run(
    at(
      "2026-12-09T09:00:00Z",
      Effect.orDie(
        createQuote({
          clientId,
          subject: "Supports de téléphone",
          slicedFileId: file.id,
          spoolId: 1,
          printerId: 1,
          name: "phone-stand",
          quantity: 10,
          realMarginPercent: 50
        })
      )
    )
  )
  setFakeQuoteStatus(1, "sent")
})

describe("a sent quote whose validity has passed", () => {
  it("is cancelled when it is opened the day after its end of validity, its prices unchanged", async () => {
    const sent = await openedAt(lastDay)
    expect(sent).toMatchObject({ status: "sent", validUntil })

    const opened = await openedAt(dayAfter)

    expect(opened.status).toBe("cancelled")
    expect(opened).toEqual({ ...sent, status: "cancelled" })
    expect(
      await runResultOnFakes(
        at(
          dayAfter,
          adjustQuote(number, {
            rushSurchargePercent: 20,
            discountPercent: 10,
            depositPercent: 50,
            leadTimeBusinessDays: 15,
            validityDays: 365
          })
        )
      )
    ).toEqual({ ok: false, error: "QuoteNotDraft" })
    expect((await openedAt(dayAfter)).totalCents).toBe(sent.totalCents)
  })

  it("expires at midnight of the time zone of the settings", async () => {
    // 7 February, 23:30 in Paris: still its last day.
    expect((await openedAt("2027-02-07T22:30:00Z")).status).toBe("sent")
    // 8 February, 00:30 in Paris, still 7 February in New York.
    resetSettingsFake(settings("America/New_York"))
    expect((await openedAt("2027-02-07T23:30:00Z")).status).toBe("sent")
    resetSettingsFake(settings("Europe/Paris"))
    expect((await openedAt("2027-02-07T23:30:00Z")).status).toBe("cancelled")
  })

  it("can no longer be marked accepted nor declined", async () => {
    for (const decision of ["accepted", "declined"] as const) {
      expect(
        await runResultOnFakes(at(dayAfter, decideQuote(number, decision)))
      ).toEqual({ ok: false, error: "QuoteNotSent" })
      expect(fakeQuoteRows()[0]).toMatchObject({
        status: "cancelled",
        decidedAt: null
      })
    }
  })

  it("can no longer be modified into a new version", async () => {
    expect(await runResultOnFakes(at(dayAfter, reviseQuote(number)))).toEqual({
      ok: false,
      error: "QuoteNotSent"
    })
    expect(fakeQuoteRows()).toEqual([
      expect.objectContaining({
        status: "cancelled",
        cancelledAt: new Date(dayAfter),
        replacedById: null
      })
    ])
  })

  it("is listed in the cancelled tab, no longer in the sent one", async () => {
    const before = await run(at(lastDay, listQuotes))
    expect(before.quotesByTab.sent.map((row) => row.quoteNumber)).toEqual([
      number
    ])

    const { quotesByTab } = await run(at(dayAfter, listQuotes))

    expect(quotesByTab.sent).toEqual([])
    expect(quotesByTab.cancelled).toEqual([
      { ...before.quotesByTab.sent[0], status: "cancelled" }
    ])
    expect(quotesByTab.all.map((row) => row.status)).toEqual(["cancelled"])
  })

  it("shows cancelled on its client's record", async () => {
    expect(
      (await run(at(lastDay, listClientQuotes(clientId)))).map(
        (row) => row.status
      )
    ).toEqual(["sent"])

    expect(
      (await run(at(dayAfter, listClientQuotes(clientId)))).map(
        (row) => row.status
      )
    ).toEqual(["cancelled"])
  })
})
