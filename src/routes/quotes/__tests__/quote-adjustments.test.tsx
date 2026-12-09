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
import { formatCents } from "@/lib/format"
import { labels } from "@/lib/labels"
import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { getQuotePdf } from "@/services/quote-pdf.service"
import {
  adjustQuote,
  createQuote,
  getQuote,
  listQuoteChoices,
  type QuoteView
} from "@/services/quotes.service"
import type { QuoteAdjustmentsFields } from "@/services/quotes.validator"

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

// A draft of 10 pieces, with the defaults of the settings (minimum price
// 20 €, deposit 40 %, lead time 5 business days) or the minimum price given.
async function createDraft(minimumPriceCents = 2000) {
  resetQuotesFake()
  resetSettingsFake({
    ...laborRatesExample,
    ...quoteDefaultsExample,
    minimumPriceCents,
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
const adjustQuoteFn = vi.fn(
  (quoteNumber: string, adjustments: QuoteAdjustmentsFields) =>
    runResultOnFakes(adjustQuote(quoteNumber, adjustments))
)

const money = (cents: number) => formatCents(cents, "EUR")

// Editing the quote and its line is tested in quote-edit.test.tsx.
const renderQuote = async (quote: QuoteView) =>
  renderScreen(
    <QuoteDetailScreen
      quote={quote}
      pdf={(await run(getQuotePdf(number)))!}
      choices={await run(listQuoteChoices)}
      adjustQuote={adjustQuoteFn}
      editQuote={vi.fn()}
      editQuoteLine={vi.fn()}
      setLineMinutes={vi.fn()}
      sendQuote={vi.fn()}
      reviseQuote={vi.fn()}
      deleteQuote={vi.fn()}
      recalculateQuote={vi.fn()}
      decideQuote={vi.fn()}
    />
  )

const panel = () =>
  within(screen.getByRole("region", { name: "Ajustements du devis" }))
const summary = () => within(screen.getByRole("complementary"))
const bar = () =>
  within(screen.getByRole("region", { name: "Résumé du devis" }))
const type = (label: string, text: string) =>
  fireEvent.change(panel().getByLabelText(label), { target: { value: text } })
const save = () =>
  fireEvent.click(panel().getByRole("button", { name: "Enregistrer" }))

beforeEach(async () => {
  adjustQuoteFn.mockClear()
  vi.spyOn(toast, "success").mockClear()
  vi.spyOn(toast, "error").mockClear()
  await createDraft()
})
afterEach(cleanup)

describe("QuoteDetailScreen, adjustments", () => {
  it("saves the rush surcharge, the discount, the deposit and the lead time of a draft", async () => {
    await renderQuote(await readQuote())

    type("Urgence", "20 %")
    type("Remise sur le total", "10")
    type("Acompte demandé", "30 %")
    type("Délai de réalisation", "15 jours ouvrés")
    save()

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Ajustements enregistrés.")
    )
    expect(adjustQuoteFn).toHaveBeenCalledWith(number, {
      rushSurchargePercent: 20,
      discountPercent: 10,
      depositPercent: 30,
      leadTimeBusinessDays: 15,
      validityDays: 60
    })
    expect(await readQuote()).toMatchObject({
      rushSurchargePercent: 20,
      discountPercent: 10,
      depositPercent: 30,
      leadTimeBusinessDays: 15
    })
  })

  it("sums up the subtotal, the rush surcharge, the discount, the deposit and the balance", async () => {
    await runResultOnFakes(
      adjustQuote(number, {
        rushSurchargePercent: 20,
        discountPercent: 10,
        depositPercent: 30,
        leadTimeBusinessDays: 5,
        validityDays: 30
      })
    )
    const quote = await readQuote()
    expect(quote.totalCents).not.toBe(quote.subtotalCents)
    await renderQuote(quote)

    const row = (label: string) =>
      summary().getByText(label, { selector: "dt" }).parentElement?.textContent
    expect(row("Sous-total des pièces")).toBe(
      `Sous-total des pièces${money(quote.subtotalCents)}`
    )
    expect(row("Urgence")).toBe(
      `Urgence+ 20 %, soit ${money(quote.rushSurchargeCents)}`
    )
    expect(row("Remise")).toBe(
      `Remise− 10 %, soit ${money(quote.discountCents)}`
    )
    expect(row("Acompte de 30 %")).toBe(
      `Acompte de 30 %${money(quote.depositCents)}`
    )
    expect(row("Solde")).toBe(`Solde${money(quote.balanceCents)}`)
    expect(summary().getByText(money(quote.totalCents))).toBeTruthy()
    expect(summary().queryByText("Prix minimum appliqué")).toBeNull()
    expect(bar().getByText(money(quote.totalCents))).toBeTruthy()
  })

  it("previews the PDF with the subtotal, the rush surcharge and the discount saved", async () => {
    await runResultOnFakes(
      adjustQuote(number, {
        rushSurchargePercent: 20,
        discountPercent: 10,
        depositPercent: 30,
        leadTimeBusinessDays: 5,
        validityDays: 60
      })
    )
    const quote = await readQuote()
    await renderQuote(quote)

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const paper = within(
      within(await screen.findByRole("dialog")).getByRole("article")
    )
    const total = (label: string) =>
      paper.getByText(label, { selector: "p" }).textContent
    expect(total("Sous-total HT")).toBe(
      `Sous-total HT ${money(quote.subtotalCents)}`
    )
    expect(total("Majoration urgence (20 %)")).toBe(
      `Majoration urgence (20 %) ${money(quote.rushSurchargeCents)}`
    )
    expect(total("Remise (10 %)")).toBe(
      `Remise (10 %) − ${money(quote.discountCents)}`
    )
    expect(total("Total HT")).toBe(`Total HT ${money(quote.totalCents)}`)
  })

  it("shows neither subtotal, rush surcharge nor discount without them", async () => {
    await renderQuote(await readQuote())

    expect(summary().queryByText("Sous-total des pièces")).toBeNull()
    expect(summary().queryByText("Urgence")).toBeNull()
    expect(summary().queryByText("Remise")).toBeNull()
    expect(summary().getByText("Solde")).toBeTruthy()
  })

  it("shows the minimum price when the total is below it", async () => {
    await createDraft(1_000_000)
    const quote = await readQuote()
    await renderQuote(quote)

    expect(quote.totalCents).toBe(1_000_000)
    // The total and the line of the minimum price.
    expect(summary().getAllByText(money(1_000_000))).toHaveLength(2)
    expect(
      summary().getByText("Prix minimum appliqué").parentElement?.textContent
    ).toBe(`Prix minimum appliqué${money(1_000_000)}`)
    expect(bar().getByText(money(1_000_000))).toBeTruthy()
  })

  it("refuses a percentage outside 0 to 100 % or a lead time outside 0 to 365 business days, and sends nothing", async () => {
    await renderQuote(await readQuote())

    type("Urgence", "101 %")
    type("Remise sur le total", "-5")
    type("Acompte demandé", "150 %")
    type("Délai de réalisation", "366 jours ouvrés")
    save()

    expect(await panel().findByText("L’urgence va de 0 à 100 %.")).toBeTruthy()
    expect(panel().getByText("La remise va de 0 à 100 %.")).toBeTruthy()
    expect(panel().getByText("L’acompte va de 0 à 100 %.")).toBeTruthy()
    expect(
      panel().getByText("Le délai de réalisation va de 0 à 365 jours ouvrés.")
    ).toBeTruthy()
    expect(panel().getByLabelText("Urgence").getAttribute("aria-invalid")).toBe(
      "true"
    )
    expect(adjustQuoteFn).not.toHaveBeenCalled()
  })

  it("refuses a text that is not a whole percentage or a number of days", async () => {
    await renderQuote(await readQuote())

    type("Acompte demandé", "trente")
    type("Délai de réalisation", "2,5")
    save()

    expect(
      await panel().findByText("Pourcentage entier invalide, par exemple 5 %.")
    ).toBeTruthy()
    expect(
      panel().getByText(
        "Nombre de jours invalide, par exemple 10 jours ouvrés."
      )
    ).toBeTruthy()
    expect(adjustQuoteFn).not.toHaveBeenCalled()
  })

  it("shows the error of a quote that is no longer a draft", async () => {
    await renderQuote(await readQuote())
    setFakeQuoteStatus(1, "sent")

    type("Urgence", "20 %")
    save()

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(labels.errors.QuoteNotDraft)
    )
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("shows the adjustments of a quote that is no longer a draft, without saving them", async () => {
    setFakeQuoteStatus(1, "sent")
    await renderQuote(await readQuote())

    for (const label of [
      "Urgence",
      "Remise sur le total",
      "Acompte demandé",
      "Validité",
      "Délai de réalisation"
    ])
      expect(
        (panel().getByLabelText(label) as HTMLInputElement).disabled,
        label
      ).toBe(true)
    expect(panel().queryByRole("button", { name: "Enregistrer" })).toBeNull()
  })
})
