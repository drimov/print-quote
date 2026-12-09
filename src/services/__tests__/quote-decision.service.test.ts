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
import type { QuoteStatus } from "@/data/schema"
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
  editQuote,
  getQuote,
  type QuoteDecision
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
  freezeFakesClock,
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

// Read on 12 December 2026, before the end of validity of the quotes sent
// here: they stay sent (story 28).
freezeFakesClock("2026-12-12T15:00:00Z")

const number = "D-20261209-01"
// The moment the printer marks the quote, frozen.
const decidedAt = "2026-12-12T15:00:00Z"

// Marks the quote at this moment: its result as the server function gives it
// back.
const decide = (
  decision: QuoteDecision,
  { at = decidedAt, quoteNumber = number } = {}
) =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse(at))
      return yield* decideQuote(quoteNumber, decision)
    }).pipe(Effect.provide(TestClock.layer()))
  )

const readQuote = async () => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

const settings = (timeZone: string) => ({
  ...laborRatesExample,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone
})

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
  const clientId = await run(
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
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-09T09:00:00Z"))
      return yield* Effect.orDie(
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
    }).pipe(Effect.provide(TestClock.layer()))
  )
  setFakeQuoteStatus(1, "sent")
})

describe("decideQuote", () => {
  it("marks a sent quote accepted at this moment, and gives the month it counts in", async () => {
    expect(await decide("accepted")).toEqual({
      ok: true,
      value: { month: "2026-12" }
    })

    expect((await readQuote()).status).toBe("accepted")
    expect(fakeQuoteRows()[0]?.decidedAt).toEqual(new Date(decidedAt))
  })

  it("marks a sent quote declined at this moment", async () => {
    expect(await decide("declined")).toEqual({
      ok: true,
      value: { month: "2026-12" }
    })

    expect((await readQuote()).status).toBe("declined")
    expect(fakeQuoteRows()[0]?.decidedAt).toEqual(new Date(decidedAt))
  })

  it("gives the month of the acceptance in the time zone of the settings", async () => {
    // 31 December, 23:30 UTC: already January in Paris, still December in New York.
    const lastEvening = "2026-12-31T23:30:00Z"
    expect(await decide("accepted", { at: lastEvening })).toEqual({
      ok: true,
      value: { month: "2027-01" }
    })

    setFakeQuoteStatus(1, "sent")
    resetSettingsFake(settings("America/New_York"))
    expect(await decide("accepted", { at: lastEvening })).toEqual({
      ok: true,
      value: { month: "2026-12" }
    })
  })

  it("marks only a sent quote: a draft, an accepted, a declined or a cancelled one stays as it is", async () => {
    const others: QuoteStatus[] = ["draft", "accepted", "declined", "cancelled"]
    for (const status of others) {
      setFakeQuoteStatus(1, status)
      for (const decision of ["accepted", "declined"] as const) {
        expect(await decide(decision)).toEqual({
          ok: false,
          error: "QuoteNotSent"
        })
        expect((await readQuote()).status).toBe(status)
        expect(fakeQuoteRows()[0]?.decidedAt).toBeNull()
      }
    }
  })

  it("keeps the prices of an accepted or declined quote", async () => {
    for (const decision of ["accepted", "declined"] as const) {
      setFakeQuoteStatus(1, "sent")
      const before = await readQuote()
      await decide(decision)

      expect(
        await runResultOnFakes(
          adjustQuote(number, {
            rushSurchargePercent: 20,
            discountPercent: 10,
            depositPercent: 50,
            leadTimeBusinessDays: 15,
            validityDays: 45
          })
        )
      ).toEqual({ ok: false, error: "QuoteNotDraft" })
      expect(
        await runResultOnFakes(
          editQuote(number, { clientId: 1, subject: "Autre objet" })
        )
      ).toEqual({ ok: false, error: "QuoteNotDraft" })
      const after = await readQuote()
      expect(after.status).toBe(decision)
      expect(after).toMatchObject({
        subject: before.subject,
        totalCents: before.totalCents,
        costPriceCents: before.costPriceCents,
        netProfitCents: before.netProfitCents,
        rushSurchargePercent: 0,
        discountPercent: 0
      })
    }
  })

  it("stops on a quote that does not exist", async () => {
    await expect(
      decide("accepted", { quoteNumber: "D-20261209-02" })
    ).rejects.toThrow("No quote")
    await expect(decide("accepted", { quoteNumber: "D-2026" })).rejects.toThrow(
      "No quote"
    )
  })
})
