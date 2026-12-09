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
  getQuote,
  listQuoteChoices,
  recalculateQuote,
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
  runOnFakes as run,
  runResultOnFakes
} from "@/services/__tests__/run-on-fakes"

const number = "D-20261209-01"
const settings = {
  ...laborRatesExample,
  ...quoteDefaultsExample,
  currency: "EUR",
  timeZone: "Europe/Paris"
}
const notice = "Réglages modifiés depuis le calcul de ce brouillon."
const barWarning = "Réglages modifiés depuis le calcul : à recalculer."

// A draft of 10 phone stands, created on 9 December 2026.
beforeEach(async () => {
  recalculateQuoteFn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
  resetQuotesFake()
  resetSettingsFake(settings)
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
})
afterEach(cleanup)

const readQuote = async (): Promise<QuoteView> => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

// The server function, run on the fakes.
const recalculateQuoteFn = vi.fn((quoteNumber: string) =>
  runResultOnFakes(recalculateQuote(quoteNumber))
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
      decideQuote={vi.fn()}
      reviseQuote={vi.fn()}
      deleteQuote={vi.fn()}
      recalculateQuote={recalculateQuoteFn}
    />
  )

const summary = () => within(screen.getByRole("complementary"))
const bar = () =>
  within(screen.getByRole("region", { name: "Résumé du devis" }))
// The slicer's 10 min at 90 €/h instead of 30 €/h.
const raiseSlicerRate = () =>
  resetSettingsFake({ ...settings, laborRateSlicerCents: 9000 })

describe("QuoteDetailScreen, settings changed since the calculation", () => {
  it("warns on the draft and offers « Recalculer »", async () => {
    raiseSlicerRate()
    await renderQuote(await readQuote())

    const status = screen.getByRole("status")
    expect(status.textContent).toContain(notice)
    expect(
      within(status).getByRole("button", { name: "Recalculer" })
    ).toBeTruthy()
  })

  it("keeps its prices until « Recalculer » is clicked, then shows the new ones", async () => {
    raiseSlicerRate()
    await renderQuote(await readQuote())
    expect(summary().getByText("148,82 €")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Recalculer" }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Brouillon recalculé avec les réglages actuels."
      )
    )
    expect(recalculateQuoteFn).toHaveBeenCalledWith(number)
    cleanup()
    await renderQuote(await readQuote())
    expect(summary().getByText("168,82 €")).toBeTruthy()
    expect(screen.queryByText(notice)).toBeNull()
  })

  it("shows the error of a quote that can no longer be recalculated", async () => {
    raiseSlicerRate()
    await renderQuote(await readQuote())
    setFakeQuoteStatus(1, "sent")

    fireEvent.click(screen.getByRole("button", { name: "Recalculer" }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotDraft)
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("keeps the warning in the summary bar below lg", async () => {
    raiseSlicerRate()
    await renderQuote(await readQuote())

    fireEvent.click(bar().getByLabelText(barWarning))
    expect(
      await screen.findByText(barWarning, {
        selector: "[data-slot=popover-content]"
      })
    ).toBeTruthy()
  })

  it("never warns on a quote that is no longer a draft", async () => {
    setFakeQuoteStatus(1, "accepted")
    raiseSlicerRate()
    await renderQuote(await readQuote())

    expect(screen.queryByText(notice)).toBeNull()
    expect(screen.queryByRole("button", { name: "Recalculer" })).toBeNull()
    expect(summary().getByText("148,82 €")).toBeTruthy()
  })
})
