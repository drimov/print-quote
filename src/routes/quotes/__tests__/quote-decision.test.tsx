import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within
} from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import {
  laborRatesExample,
  quoteDefaultsExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { labels } from "@/lib/labels"
import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { getQuotePdf } from "@/services/quote-pdf.service"
import {
  createQuote,
  decideQuote,
  getQuote,
  listQuoteChoices,
  type QuoteDecision,
  type QuoteView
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

// A quote of 10 phone stands, created on 9 December 2026, then sent.
async function createSentQuote() {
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
}

const readQuote = async (): Promise<QuoteView> => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

// The server function, run on the fakes on 12 December 2026.
const decideQuoteFn = vi.fn((quoteNumber: string, decision: QuoteDecision) =>
  runResultOnFakes(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-12T15:00:00Z"))
      return yield* decideQuote(quoteNumber, decision)
    }).pipe(Effect.provide(TestClock.layer()))
  )
)

const renderQuote = async (quote: QuoteView) =>
  renderScreen(
    <QuoteDetailScreen
      quote={quote}
      pdf={(await run(getQuotePdf(number)))!}
      choices={await run(listQuoteChoices)}
      adjustQuote={vi.fn()}
      editQuote={vi.fn()}
      editQuoteLine={vi.fn()}
      setLineMinutes={vi.fn()}
      sendQuote={vi.fn()}
      decideQuote={decideQuoteFn}
      reviseQuote={vi.fn()}
      deleteQuote={vi.fn()}
      recalculateQuote={vi.fn()}
    />
  )

// The summary column; the bar below `lg` repeats its main action.
const summary = () => within(screen.getByRole("complementary"))
const header = () => within(screen.getByRole("banner"))
const click = (name: string) =>
  fireEvent.click(summary().getByRole("button", { name }))

beforeEach(async () => {
  decideQuoteFn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
  await createSentQuote()
})
afterEach(cleanup)

describe("QuoteDetailScreen, marking a sent quote", () => {
  it("marks it accepted, says which month's revenue it counts in, and its badge changes", async () => {
    await renderQuote(await readQuote())
    expect(header().getByText("Envoyé")).toBeTruthy()

    click("Marquer accepté")

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "D-20261209-01 accepté : il compte dans le chiffre d’affaires de décembre."
      )
    )
    expect(decideQuoteFn).toHaveBeenCalledWith(number, "accepted")
    cleanup()
    await renderQuote(await readQuote())
    expect(header().getByText("Accepté")).toBeTruthy()
    expect(summary().queryByRole("button", { name: "Marquer accepté" })).toBe(
      null
    )
  })

  it("marks it declined, and its badge changes", async () => {
    await renderQuote(await readQuote())

    click("Marquer refusé")

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("D-20261209-01 refusé.")
    )
    expect(decideQuoteFn).toHaveBeenCalledWith(number, "declined")
    cleanup()
    await renderQuote(await readQuote())
    expect(header().getByText("Refusé")).toBeTruthy()
    expect(summary().queryByRole("button", { name: "Marquer refusé" })).toBe(
      null
    )
  })

  it("shows the error of a quote no longer waiting for an answer", async () => {
    await renderQuote(await readQuote())
    setFakeQuoteStatus(1, "cancelled")

    click("Marquer accepté")

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotSent)
    )
    expect(toast.success).not.toHaveBeenCalled()
  })
})

describe("QuoteDetailScreen, a sent quote whose validity has passed", () => {
  // Valid 60 days from 9 December 2026: until 7 February 2027.
  const lastDay = "2027-02-07T11:00:00Z"
  const dayAfter = "2027-02-08T11:00:00Z"
  const openedAt = async (moment: string) => {
    const quote = await run(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse(moment))
        return yield* getQuote(number)
      }).pipe(Effect.provide(TestClock.layer()))
    )
    if (!quote) throw new Error("The quote was not created")
    return quote
  }

  it("is cancelled when opened, and can no longer be marked accepted nor declined", async () => {
    await renderQuote(await openedAt(lastDay))
    expect(header().getByText("Envoyé")).toBeTruthy()
    cleanup()

    await renderQuote(await openedAt(dayAfter))

    expect(header().getByText("Annulé")).toBeTruthy()
    for (const name of ["Marquer accepté", "Marquer refusé"])
      expect(screen.queryByRole("button", { name })).toBe(null)
  })

  it("refuses the acceptance from a page left open since its last day", async () => {
    const decideLater = vi.fn((quoteNumber: string, decision: QuoteDecision) =>
      runResultOnFakes(
        Effect.gen(function* () {
          yield* TestClock.setTime(Date.parse(dayAfter))
          return yield* decideQuote(quoteNumber, decision)
        }).pipe(Effect.provide(TestClock.layer()))
      )
    )
    await renderScreen(
      <QuoteDetailScreen
        quote={await openedAt(lastDay)}
        pdf={(await run(getQuotePdf(number)))!}
        choices={await run(listQuoteChoices)}
        adjustQuote={vi.fn()}
        editQuote={vi.fn()}
        editQuoteLine={vi.fn()}
        setLineMinutes={vi.fn()}
        sendQuote={vi.fn()}
        decideQuote={decideLater}
        reviseQuote={vi.fn()}
        deleteQuote={vi.fn()}
        recalculateQuote={vi.fn()}
      />
    )

    click("Marquer accepté")

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotSent)
    )
    expect(toast.success).not.toHaveBeenCalled()
    expect((await openedAt(dayAfter)).status).toBe("cancelled")
  })
})
