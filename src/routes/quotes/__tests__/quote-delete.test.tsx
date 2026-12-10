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
import type { QuoteStatus } from "@/data/schema"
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
  deleteQuote,
  getQuote,
  listQuoteChoices,
  listQuotes,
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

// A draft of 10 phone stands, created on 9 December 2026.
async function createDraft() {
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
}

const readQuote = async (): Promise<QuoteView> => {
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

// The server function, run on the fakes.
const deleteQuoteFn = vi.fn((quoteNumber: string) =>
  runResultOnFakes(deleteQuote(quoteNumber))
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
      recalculateQuote={vi.fn()}
      deleteQuote={deleteQuoteFn}
    />
  )

const summary = () => within(screen.getByRole("complementary"))
const deleteAction = "Supprimer le brouillon"

beforeEach(async () => {
  deleteQuoteFn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
  await createDraft()
})
afterEach(cleanup)

describe("QuoteDetailScreen, deleting a draft", () => {
  it("deletes it, says so and goes back to the list, where it no longer is", async () => {
    const { router } = await renderQuote(await readQuote())

    fireEvent.click(summary().getByRole("button", { name: deleteAction }))

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("D-20261209-01 supprimé.")
    )
    expect(deleteQuoteFn).toHaveBeenCalledWith(number)
    await waitFor(() => expect(router.state.location.pathname).toBe("/quotes"))
    expect((await run(listQuotes)).quotesByTab.all).toEqual([])
  })

  it("reads the list once, by the navigation: never a second reload behind it", async () => {
    const { router } = await renderQuote(await readQuote())
    const invalidate = vi.spyOn(router, "invalidate")

    fireEvent.click(summary().getByRole("button", { name: deleteAction }))

    await waitFor(() => expect(router.state.location.pathname).toBe("/quotes"))
    await waitFor(() => expect(router.state.status).toBe("idle"))
    expect(invalidate).not.toHaveBeenCalled()
  })

  it("offers it on a draft only: a sent, accepted, declined or cancelled quote cannot be deleted", async () => {
    const statuses: QuoteStatus[] = [
      "draft",
      "sent",
      "accepted",
      "declined",
      "cancelled"
    ]
    for (const status of statuses) {
      setFakeQuoteStatus(1, status)
      await renderQuote(await readQuote())

      expect(
        screen.queryAllByRole("button", { name: deleteAction })
      ).toHaveLength(status === "draft" ? 1 : 0)
      cleanup()
    }
  })

  it("shows the error of a draft sent in between, keeps it and reads it again", async () => {
    const { router } = await renderQuote(await readQuote())
    const invalidate = vi.spyOn(router, "invalidate")
    setFakeQuoteStatus(1, "sent")

    fireEvent.click(summary().getByRole("button", { name: deleteAction }))

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotDraft)
    )
    await waitFor(() => expect(invalidate).toHaveBeenCalled())
    expect(toast.success).not.toHaveBeenCalled()
    expect((await readQuote()).status).toBe("sent")
  })
})
