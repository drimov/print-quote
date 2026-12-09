import { cleanup, fireEvent, screen, within } from "@testing-library/react"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderScreen } from "@/__tests__/render-screen"
import { Button } from "@/components/ui/button"
import {
  electricityExample,
  fixedCostsExample,
  laborRatesExample,
  quoteDefaultsExample,
  quoteHeaderExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import { addProduct, resetProductsFake } from "@/data/products.repository.fake"
import { markQuoteSent, resetQuotesFake } from "@/data/quotes.repository.fake"
import { resetSettingsFake } from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { formatCents } from "@/lib/format"
import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import { pngLogoDataUrl } from "@/services/__tests__/logo-fixtures"
import { getQuotePdf, type QuotePdf } from "@/services/quote-pdf.service"
import {
  addQuoteLine,
  createProductQuote,
  createQuote,
  getQuote,
  listQuoteChoices,
  type QuoteChoices,
  type QuoteView
} from "@/services/quotes.service"
import { saveQuoteDefaults, saveQuoteHeader } from "@/services/settings.service"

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
vi.mock(
  "@/data/products.repository",
  () => import("@/data/products.repository.fake")
)

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

// 10 pieces of 20 g, 4 copies on a plate of 2 h: 3 plates, 200 g at 25 € the
// kg, on a printer at 0,26 €/h, with the settings of the prototype.
async function calculatedQuote(): Promise<QuoteView> {
  resetQuotesFake()
  resetSettingsFake({
    ...laborRatesExample,
    ...electricityExample,
    kwhPriceTenThousandths: 2000,
    ...fixedCostsExample,
    ...quoteDefaultsExample,
    ...quoteHeaderExample,
    currency: "EUR",
    timeZone: "Europe/Paris"
  })
  resetPrintersFake(
    [
      {
        model: "Voron 2.4 350",
        purchasePriceCents: 160000,
        upgradesCents: 0,
        resaleValueCents: 0,
        lifetimeMinutes: 8000 * 60,
        powerWatts: 200,
        preheatMinutes: 0
      }
    ],
    [
      {
        printerId: 1,
        name: "Buse",
        priceCents: 3000,
        lifetimeMinutes: 500 * 60,
        usedMinutes: 0
      }
    ]
  )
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
      address: "3 place Carnot, 69002 Lyon"
    })
  )
  const file = await run(
    addSlicedFile({
      ...sampleValues,
      copies: 4,
      filamentHundredthsGrams: 8000,
      printSeconds: 7200
    })
  )
  const number = await run(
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
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

// Saving the adjustments is tested in quote-adjustments.test.tsx, editing
// the quote and its line in quote-edit.test.tsx.
const saving = {
  adjustQuote: vi.fn(),
  editQuote: vi.fn(),
  editQuoteLine: vi.fn(),
  setLineMinutes: vi.fn(),
  sendQuote: vi.fn(),
  reviseQuote: vi.fn(),
  deleteQuote: vi.fn(),
  recalculateQuote: vi.fn(),
  decideQuote: vi.fn()
}

let quote: QuoteView
let pdf: QuotePdf
let choices: QuoteChoices
beforeEach(async () => {
  quote = await calculatedQuote()
  choices = await run(listQuoteChoices)
  pdf = (await run(getQuotePdf(quote.quoteNumber)))!
})
afterEach(cleanup)

// The summary column; the bar below `lg` repeats its main action.
const summary = () => within(screen.getByRole("complementary"))

const costRow = (label: string) =>
  screen.getByText(label, { selector: "td" }).closest("tr")?.textContent

// The same plate and settings, quoted from a product of the catalog: 40 % of
// real margin, 12 min of finishing per piece.
async function productQuote(): Promise<QuoteView> {
  resetProductsFake()
  const productId = await run(
    addProduct({
      name: "Silencieux",
      slicedFileId: 1,
      designMinutes: 0,
      slicerMinutes: 10,
      launchMinutes: 5,
      removalMinutes: 3,
      finishingMinutes: 12,
      qualityMinutes: 2,
      realMarginPercent: 40
    })
  )
  const number = await run(
    Effect.gen(function* () {
      yield* TestClock.setTime(Date.parse("2026-12-09T09:00:00Z"))
      return yield* Effect.orDie(
        createProductQuote({
          clientId: 1,
          subject: "Silencieux",
          productId,
          spoolId: 1,
          printerId: 1,
          quantity: 10
        })
      )
    }).pipe(Effect.provide(TestClock.layer()))
  )
  const quote = await run(getQuote(number))
  if (!quote) throw new Error("The quote was not created")
  return quote
}

describe("QuoteDetailScreen", () => {
  it("opens a calculated quote as a draft, with its client, subject and dates", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    expect(
      screen.getByRole("heading", { level: 1, name: "D-20261209-01" })
    ).toBeTruthy()
    expect(screen.getByText("Brouillon")).toBeTruthy()
    expect(
      screen.getByText(
        "Garage Moreau, Supports de téléphone. Émis le 9 déc., valable jusqu’au 7 févr. 2027."
      )
    ).toBeTruthy()
    expect(
      screen.getByRole("combobox", { name: "Client" }).textContent
    ).toContain("Garage Moreau")
    expect(
      (screen.getByRole("textbox", { name: "Objet" }) as HTMLInputElement).value
    ).toBe("Supports de téléphone")
  })

  it("lists the piece with its spool, the filament counted and its plates", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    const piece = screen.getByRole("button", { name: /10 × phone-stand/ })
    expect(piece.textContent).toContain("Pièce ponctuelle")
    expect(piece.textContent).toContain("Marge réelle 50 %")
    expect(piece.textContent).toContain("PETG Prusament orange, 200 g")
    expect(piece.textContent).toContain("Voron 2.4 350, 3 plateaux de 2 h")
    expect(screen.getByRole("link", { name: "Ajouter une pièce" })).toBeTruthy()
  })

  it("details the cost price of the piece, item by item, and its sale price", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    expect(costRow("Filament")).toBe("Filament5,00 €")
    expect(costRow("Électricité")).toBe("Électricité0,24 €")
    // 6 h × (0,20 € of depreciation + 0,06 € of wear).
    expect(costRow("Usure machine")).toBe("Usure machine1,56 €")
    // Without a failure rate saved for PETG.
    expect(costRow("Échecs")).toBe("Échecs0,00 €")
    expect(costRow("Consommables")).toBe("Consommables0,60 €")
    expect(costRow("Frais fixes")).toBe("Frais fixes8,40 €")
    expect(costRow("Main-d’œuvre")).toBe("Main-d’œuvre72,50 €")
    expect(costRow("Autres coûts")).toBe("Autres coûts0,00 €")
    expect(costRow("Coût de revient")).toBe("Coût de revient88,30 €")
    expect(screen.getByText("176,60 €", { selector: "dd" })).toBeTruthy()
    expect(screen.getByText("17,66 €")).toBeTruthy()
    expect(
      (screen.getByLabelText("Autres coûts") as HTMLInputElement).value
    ).toBe("0,00 €")
  })

  it("prefills the labor minutes of the one-off part, by unit, with their amount", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    const labor = within(
      screen.getByRole("region", { name: "Main-d’œuvre, par étape" })
    )
    expect(
      labor.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)
    ).toEqual(["Une fois par lot", "À chaque plateau", "À chaque pièce"])
    const minutes = (label: string) =>
      (labor.getByLabelText(label) as HTMLInputElement).value
    expect(minutes("Design et réparation")).toBe("0 min")
    expect(minutes("Préparation dans le slicer")).toBe("10 min")
    expect(minutes("Lancement")).toBe("5 min")
    expect(minutes("Retrait et supports")).toBe("3 min")
    expect(minutes("Finition")).toBe("5 min")
    expect(minutes("Contrôle qualité")).toBe("2 min")
    // 5 min on each of the 3 plates, 5 min on each of the 10 pieces.
    expect(labor.getByText("7,50 €")).toBeTruthy()
    expect(labor.getByText("25,00 €")).toBeTruthy()
  })

  it("sums the quote up: total, deposit, net profit, real margin, hourly earnings and time spent", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    const column = summary()
    expect(column.getByText("176,60 €")).toBeTruthy()
    expect(column.getByText("Acompte de 40 %")).toBeTruthy()
    expect(column.getByText("70,64 €")).toBeTruthy()
    expect(column.getAllByText("88,30 €")).toHaveLength(2)
    expect(column.getByText("50 %")).toBeTruthy()
    // 88,30 € over 6 h of print and 2 h 05 of labor.
    expect(column.getByText("10,92 €/h")).toBeTruthy()
    expect(column.getByText("8 h 05")).toBeTruthy()
    expect(
      column.getByRole("button", { name: "Envoyer au client" })
    ).toBeTruthy()
    expect(column.getByRole("button", { name: "Aperçu du PDF" })).toBeTruthy()
  })

  it("shows the adjustments taken from the settings", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    const value = (label: string) =>
      (screen.getByLabelText(label) as HTMLInputElement).value
    expect(value("Urgence")).toBe("0 %")
    expect(value("Remise sur le total")).toBe("0 %")
    expect(value("Acompte demandé")).toBe("40 %")
    expect(value("Validité")).toBe("60 jours")
    expect(value("Délai de réalisation")).toBe("5 jours ouvrés")
  })

  it("sums the quote up in a bar with its main action, without warning", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    const bar = within(screen.getByRole("region", { name: "Résumé du devis" }))
    expect(bar.getByText("176,60 €")).toBeTruthy()
    expect(bar.getByText("88,30 € · 50 %")).toBeTruthy()
    expect(bar.getByRole("button", { name: "Envoyer au client" })).toBeTruthy()
    expect(screen.queryByText("Recalculer")).toBeNull()
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("warns that the stock of the reference is short, and stays usable", async () => {
    // 200 g counted, 150 g left on the spool.
    resetSpoolsFake([
      {
        id: 1,
        material: "PETG",
        brand: "Prusament",
        colorName: "orange",
        color: "#f2701d",
        netWeightGrams: 150,
        purchasePriceCents: 2500,
        alertThresholdGrams: 150,
        densityThousandths: null,
        archivedAt: null
      }
    ])
    const short = await run(getQuote(quote.quoteNumber))
    if (!short) throw new Error("No quote")
    await renderScreen(
      <QuoteDetailScreen
        quote={short}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )
    const warning =
      "Stock de PETG Prusament orange insuffisant : 200 g nécessaires, 150 g en bobine."

    // A spool of 150 g costs more per kg: the draft also offers « Recalculer ».
    expect(
      screen.getAllByRole("status").map((status) => status.textContent)
    ).toContain(warning)
    // The bar's warning starts with the stock's, then the settings'.
    const first = (text: string) => text.startsWith(warning)
    const bar = within(screen.getByRole("region", { name: "Résumé du devis" }))
    fireEvent.click(bar.getByLabelText(first))
    expect(
      await screen.findByText(first, {
        selector: "[data-slot=popover-content]"
      })
    ).toBeTruthy()
    expect(bar.getByRole("button", { name: "Envoyer au client" })).toBeTruthy()
    expect(
      summary().getByRole("button", { name: "Envoyer au client" })
    ).toBeTruthy()
  })

  it("writes the warning as the prototype, one per short reference", async () => {
    await renderScreen(
      <QuoteDetailScreen
        {...saving}
        choices={choices}
        pdf={pdf}
        quote={{
          ...quote,
          stockShortages: [
            {
              spoolName: "ABS Artillery turquoise",
              neededGrams: 666,
              remainingGrams: 642
            },
            {
              spoolName: "PETG Prusament orange",
              neededGrams: 1200,
              remainingGrams: 0
            }
          ]
        }}
      />
    )

    expect(
      screen.getAllByRole("status").map((status) => status.textContent)
    ).toEqual([
      "Stock d’ABS Artillery turquoise insuffisant : 666 g nécessaires, 642 g en bobine.",
      "Stock de PETG Prusament orange insuffisant : 1 200 g nécessaires, 0 g en bobine."
    ])
  })

  it("opens the email to the client of the quote", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(
      summary().getByRole("button", { name: "Envoyer au client" })
    )
    const dialog = await screen.findByRole("dialog")
    expect(
      within(dialog).getByText("Envoyer le devis D-20261209-01")
    ).toBeTruthy()
    expect(
      within(dialog).getByDisplayValue("contact@garage-moreau.fr")
    ).toBeTruthy()
    expect(
      within(dialog).getByDisplayValue(
        "Devis D-20261209-01 : Supports de téléphone"
      )
    ).toBeTruthy()
    expect(within(dialog).getByText("D-20261209-01.pdf joint")).toBeTruthy()
  })

  it("previews the PDF with the price of each piece, without costs or margin", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByText("Devis D-20261209-01")).toBeTruthy()
    expect(dialog.getByText("3 place Carnot, 69002 Lyon")).toBeTruthy()
    expect(dialog.getByText("17,66 €")).toBeTruthy()
    expect(dialog.getByText("105,96 €")).toBeTruthy()
    expect(
      dialog.getByText(/Délai de réalisation : 5 jours ouvrés/)
    ).toBeTruthy()
    expect(dialog.queryByText(/Coût de revient/)).toBeNull()
    expect(dialog.queryByText(/Marge réelle/)).toBeNull()
  })

  it("previews the PDF prepared by the server: header of the settings, client, totals, terms and approval box", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    const text = dialog.getByRole("article").textContent ?? ""
    for (const shown of [
      "Atelier Dupont 3D",
      "12 rue des Imprimeurs, 69002 Lyon",
      "SIRET 123 456 789 00012",
      "devis@atelier-dupont.fr",
      "04 72 00 00 00",
      "Garage Moreau",
      "Émis le 9 déc. 2026, valable jusqu’au 7 févr. 2027. Objet : Supports de téléphone.",
      "phone-stand",
      "Total HT",
      "Acompte à la commande (40 %)",
      "Solde à la livraison",
      "Conditions de paiement : acompte à la commande, solde à la livraison.",
      quoteDefaultsExample.legalNotice ?? "",
      "Bon pour accord, date et signature :"
    ])
      expect(text).toContain(shown)
    expect(text).toContain(pdf.totals[0]?.value)
    // No rush surcharge nor discount on this quote: no line for them.
    expect(text).not.toMatch(/Majoration|Remise|Sous-total/)
    expect(text).not.toMatch(/Bénéfice|Marge|Coût|Main-d’œuvre|Filament/)
  })

  it("shows the logo of the settings at the top of the preview, and no image without one", async () => {
    const { unmount } = await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={{ ...pdf, logo: pngLogoDataUrl }}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByRole("img", { name: "Logo" }).getAttribute("src")).toBe(
      pngLogoDataUrl
    )
    unmount()

    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )
    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const withoutLogo = within(await screen.findByRole("dialog"))
    expect(withoutLogo.queryByRole("img", { name: "Logo" })).toBeNull()
  })

  it("previews a declined quote with the header and the legal notices kept when it was sent, not the settings changed since", async () => {
    const header = quoteHeaderExample
    await run(
      markQuoteSent(
        1,
        new Date("2026-12-10T08:30:00Z"),
        {
          header,
          legalNotice: quoteDefaultsExample.legalNotice
        },
        null
      )
    )
    await run(
      Effect.gen(function* () {
        yield* saveQuoteHeader({
          ...quoteHeaderExample,
          companyName: "Atelier Martin 3D"
        })
        yield* saveQuoteDefaults({
          ...quoteDefaultsExample,
          legalNotice: "Nouvelles mentions des réglages."
        })
      })
    )

    await renderScreen(
      <QuoteDetailScreen
        quote={{ ...quote, status: "declined" }}
        pdf={(await run(getQuotePdf(quote.quoteNumber)))!}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    const text = dialog.getByRole("article").textContent ?? ""
    expect(text).toContain("Atelier Dupont 3D")
    expect(text).toContain(quoteDefaultsExample.legalNotice)
    expect(text).not.toContain("Atelier Martin 3D")
    expect(text).not.toContain("Nouvelles mentions des réglages.")
  })

  it("downloads the PDF file of the quote from the preview", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={quote}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    const download = dialog.getByRole("link", { name: "Télécharger le PDF" })
    expect(download.getAttribute("href")).toBe("/quotes/D-20261209-01/pdf")
    expect(download.getAttribute("download")).toBe("D-20261209-01.pdf")
  })

  it("previews the PDF of a product line with its name and price, without its costs or margin", async () => {
    const fromProduct = await productQuote()
    const productPdf = (await run(getQuotePdf(fromProduct.quoteNumber)))!
    await renderScreen(
      <QuoteDetailScreen
        quote={fromProduct}
        pdf={productPdf}
        choices={choices}
        {...saving}
      />
    )

    fireEvent.click(summary().getByRole("button", { name: "Aperçu du PDF" }))
    const dialog = within(await screen.findByRole("dialog"))
    const row = dialog.getByRole("cell", { name: "Silencieux" }).closest("tr")
    const line = fromProduct.lines[0]!
    expect(row?.textContent).toBe(
      `Silencieux10${formatCents(line.unitPriceCents)}${formatCents(line.salePriceCents)}`
    )
    const text = dialog.getByRole("article").textContent ?? ""
    expect(text).not.toMatch(/Produit du catalogue|Marge|Coût|Bénéfice/)
  })

  it("shows the minutes of a product line on a draft without letting them be typed", async () => {
    const fromProduct = await productQuote()
    await renderScreen(
      <QuoteDetailScreen
        quote={fromProduct}
        pdf={(await run(getQuotePdf(fromProduct.quoteNumber)))!}
        choices={choices}
        {...saving}
      />
    )

    const piece = screen.getByRole("button", { name: /10 × Silencieux/ })
    expect(piece.textContent).toContain("Produit du catalogue")
    expect(piece.textContent).toContain("Marge réelle 40 %")
    expect(screen.getByText("Brouillon")).toBeTruthy()
    const labor = within(
      screen.getByRole("region", { name: "Main-d’œuvre, par étape" })
    )
    expect(labor.queryAllByRole("textbox")).toEqual([])
    // 12 min on each of the 10 pieces, at 30 €/h.
    expect(labor.getByText("Finition")).toBeTruthy()
    expect(labor.getByText(/^2 h à 30,00/)).toBeTruthy()
    expect(
      labor.getByText("Minutes du produit, à modifier dans Produits.")
    ).toBeTruthy()
  })
})

// The quote with a second piece added: 4 cable clips at 40 %, 61,83 €.
async function twoPieceQuote(): Promise<QuoteView> {
  const added = await run(
    Effect.orDie(
      addQuoteLine(quote.quoteNumber, {
        slicedFileId: 1,
        spoolId: 1,
        printerId: 1,
        name: "cable-clip",
        quantity: 4,
        realMarginPercent: 40
      })
    )
  )
  expect(added).toBe(2)
  const found = await run(getQuote(quote.quoteNumber))
  if (!found) throw new Error("The quote was not found")
  return found
}

const panelOf = (name: string) => screen.getByRole("region", { name })

describe("QuoteDetailScreen, several pieces", () => {
  it("lists every piece of the draft and adds another one to it", async () => {
    const draft = await twoPieceQuote()
    await renderScreen(
      <QuoteDetailScreen
        quote={draft}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    expect(
      screen.getByRole("button", { name: /10 × phone-stand/ })
    ).toBeTruthy()
    expect(
      screen.getByRole("button", { name: /4 × cable-clip/ }).textContent
    ).toContain("Marge réelle 40 %")
    expect(
      screen
        .getByRole("link", { name: "Ajouter une pièce" })
        .getAttribute("href")
    ).toBe("/quotes/new?quote=D-20261209-01")
  })

  it("sums the prices of the pieces into the total, before the adjustments", async () => {
    const draft = await twoPieceQuote()
    await renderScreen(
      <QuoteDetailScreen
        quote={draft}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    // 176,60 € + 61,83 €.
    expect(summary().getByText(/^238,43/)).toBeTruthy()
  })

  it("shows the panel of the piece chosen", async () => {
    const draft = await twoPieceQuote()
    await renderScreen(
      <QuoteDetailScreen
        quote={draft}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    expect(panelOf("10 × phone-stand")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /4 × cable-clip/ }))

    expect(
      screen
        .getByRole("button", { name: /4 × cable-clip/ })
        .getAttribute("aria-pressed")
    ).toBe("true")
    expect(
      screen.queryByRole("region", { name: "10 × phone-stand" })
    ).toBeNull()
    const panel = within(panelOf("4 × cable-clip"))
    expect(panel.getByText("61,83 €")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /10 × phone-stand/ }))
    expect(
      within(panelOf("10 × phone-stand")).getByText("176,60 €")
    ).toBeTruthy()
  })

  it("opens on the piece given by the address, the one just added", async () => {
    const draft = await twoPieceQuote()
    await renderScreen(
      <QuoteDetailScreen
        quote={draft}
        pdf={pdf}
        choices={choices}
        selectedLineId={2}
        {...saving}
      />
    )

    expect(panelOf("4 × cable-clip")).toBeTruthy()
    expect(
      screen
        .getByRole("button", { name: /4 × cable-clip/ })
        .getAttribute("aria-pressed")
    ).toBe("true")
  })

  it("follows the piece of the address when it changes on the same quote", async () => {
    const draft = await twoPieceQuote()
    function Browsing() {
      const [line, setLine] = useState(1)
      return (
        <>
          <Button onClick={() => setLine(2)}>go-to-line-2</Button>
          <QuoteDetailScreen
            quote={draft}
            pdf={pdf}
            choices={choices}
            selectedLineId={line}
            {...saving}
          />
        </>
      )
    }
    await renderScreen(<Browsing />)

    expect(panelOf("10 × phone-stand")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "go-to-line-2" }))

    expect(panelOf("4 × cable-clip")).toBeTruthy()
    expect(
      screen
        .getByRole("button", { name: /4 × cable-clip/ })
        .getAttribute("aria-pressed")
    ).toBe("true")
  })

  it("offers no piece to add once the quote is no longer a draft", async () => {
    await renderScreen(
      <QuoteDetailScreen
        quote={{ ...quote, status: "sent" }}
        pdf={pdf}
        choices={choices}
        {...saving}
      />
    )

    expect(screen.queryByRole("link", { name: "Ajouter une pièce" })).toBeNull()
  })
})
