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
  createQuote,
  deleteQuote,
  getQuote,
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
  freezeFakesClock,
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

// Read on 12 December 2026, before the end of validity of the quotes sent
// here: they stay sent (story 28).
freezeFakesClock("2026-12-12T15:00:00Z")

const number = "D-20261209-01"

// Runs a service on 9 December 2026, the day the quotes are created.
const onCreationDay = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(Date.parse("2026-12-09T09:00:00Z"))
    return yield* effect
  }).pipe(Effect.provide(TestClock.layer()))

let clientId = 0
let slicedFileId = 0

// A draft of 10 phone stands for Garage Moreau, created on 9 December 2026;
// gives back its number.
const createDraft = () =>
  run(
    onCreationDay(
      Effect.orDie(
        createQuote({
          clientId,
          subject: "Supports de téléphone",
          slicedFileId,
          spoolId: 1,
          printerId: 1,
          name: "phone-stand",
          quantity: 10,
          realMarginPercent: 50
        })
      )
    )
  )

beforeEach(async () => {
  resetQuotesFake()
  resetSettingsFake({
    ...laborRatesExample,
    ...quoteDefaultsExample,
    currency: "EUR",
    timeZone: "Europe/Paris"
  })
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
  slicedFileId = (
    await run(addSlicedFile({ ...sampleValues, copies: 4, printSeconds: 7200 }))
  ).id
  await createDraft()
})

const listed = async () =>
  (await run(listQuotes)).quotesByTab.all.map((row) => row.quoteNumber)

describe("deleteQuote", () => {
  it("deletes a draft: it is no longer read nor listed", async () => {
    const other = await createDraft()

    expect(await runResultOnFakes(deleteQuote(number))).toEqual({
      ok: true,
      value: undefined
    })

    expect(await run(getQuote(number))).toBeUndefined()
    expect(await listed()).toEqual([other])
  })

  it("never gives the number of a deleted draft again", async () => {
    await runResultOnFakes(deleteQuote(number))

    expect(await createDraft()).toBe("D-20261209-02")
    expect(await run(getQuote(number))).toBeUndefined()
  })

  it("deletes only a draft: a sent, accepted, declined or cancelled quote stays", async () => {
    const others: QuoteStatus[] = ["sent", "accepted", "declined", "cancelled"]
    for (const status of others) {
      setFakeQuoteStatus(1, status)

      expect(await runResultOnFakes(deleteQuote(number))).toEqual({
        ok: false,
        error: "QuoteNotDraft"
      })
      expect((await run(getQuote(number)))?.status).toBe(status)
      expect(await listed()).toEqual([number])
    }
  })

  it("deletes the draft that replaces a modified quote, which stays cancelled without its note", async () => {
    setFakeQuoteStatus(1, "sent")
    const copy = await run(onCreationDay(Effect.orDie(reviseQuote(number))))
    expect((await run(getQuote(number)))?.replacement?.quoteNumber).toBe(copy)

    expect(await runResultOnFakes(deleteQuote(copy))).toEqual({
      ok: true,
      value: undefined
    })

    const original = await run(getQuote(number))
    expect(original).toMatchObject({ status: "cancelled", replacement: null })
    expect(fakeQuoteRows()[0]?.cancelledAt).not.toBeNull()
    expect(await listed()).toEqual([number])
  })

  it("stops on a quote that does not exist", async () => {
    await expect(
      runResultOnFakes(deleteQuote("D-20261209-02"))
    ).rejects.toThrow("No quote")
    await expect(runResultOnFakes(deleteQuote("D-2026"))).rejects.toThrow(
      "No quote"
    )
  })
})
