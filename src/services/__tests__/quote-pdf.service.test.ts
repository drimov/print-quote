import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  electricityExample,
  fixedCostsExample,
  laborRatesExample,
  quoteDefaultsExample,
  quoteHeaderExample
} from "@/data/__tests__/settings-fixtures"
import { addClient, resetClientsFake } from "@/data/clients.repository.fake"
import { resetPrintersFake } from "@/data/printers.repository.fake"
import {
  markQuoteSent,
  resetQuotesFake,
  setFakeQuoteStatus
} from "@/data/quotes.repository.fake"
import {
  resetSettingsFake,
  saveCompanyLogo as writeCompanyLogo
} from "@/data/settings.repository.fake"
import {
  addSlicedFile,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import { resetSpoolsFake } from "@/data/spool.repository.fake"
import { sampleValues } from "@/services/__tests__/gcode-fixtures"
import {
  corruptPngLogoBytes,
  jpegLogoBytes,
  jpegLogoDataUrl,
  logoFile,
  pngLogoBytes,
  pngLogoDataUrl
} from "@/services/__tests__/logo-fixtures"
import {
  getQuotePdf,
  getQuotePdfFile,
  quotePdf,
  type QuotePdfSettings
} from "@/services/quote-pdf.service"
import {
  createQuote,
  getQuote,
  reviseQuote,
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

import {
  freezeFakesClock,
  runOnFakes as run,
  runResultOnFakes as runResult
} from "@/services/__tests__/run-on-fakes"
import { removeCompanyLogo, saveCompanyLogo } from "@/services/settings.service"

// Read on 12 December 2026, before the end of validity of the quote: a sent
// one stays sent (story 28).
freezeFakesClock("2026-12-12T15:00:00Z")

// 10 phone stands at 17,66 € (176,60 €, cost price 91,23 €, net profit
// 85,37 €), 30 % deposit, 5 business days, without adjustments.
const quote: QuoteView = {
  quoteId: 1,
  quoteNumber: "D-20261209-01",
  status: "draft",
  clientId: 1,
  clientName: "Garage Moreau",
  clientEmail: "contact@garage-moreau.fr",
  clientAddress: "3 place Carnot, 69002 Lyon",
  subject: "Supports de téléphone",
  issuedOn: "2026-12-09",
  validUntil: "2027-01-08",
  validityDays: 30,
  depositPercent: 30,
  leadTimeBusinessDays: 5,
  rushSurchargePercent: 0,
  discountPercent: 0,
  minimumPriceCents: 2000,
  lines: [
    {
      id: 1,
      name: "phone-stand",
      quantity: 10,
      realMarginPercent: 48,
      spoolId: 1,
      spoolName: "PETG Prusament orange",
      printerId: 1,
      printerModel: "Voron 2.4 350",
      filamentGrams: 200,
      plates: 3,
      plateMinutes: 120,
      printSeconds: 21600,
      fromProduct: false,
      laborEditable: true,
      otherCostsCents: 0,
      costs: [
        { item: "filament", amountCents: 500 },
        { item: "electricity", amountCents: 24 },
        { item: "machineWear", amountCents: 156 },
        { item: "failures", amountCents: 0 },
        { item: "consumables", amountCents: 60 },
        { item: "fixedCosts", amountCents: 840 },
        { item: "labor", amountCents: 7543 },
        { item: "otherCosts", amountCents: 0 }
      ],
      laborGroups: [],
      laborMinutes: 140,
      costPriceCents: 9123,
      salePriceCents: 17660,
      unitPriceCents: 1766
    }
  ],
  stockShortages: [],
  replacement: null,
  settingsChanged: false,
  sentPdfHeader: null,
  subtotalCents: 17660,
  rushSurchargeCents: 0,
  discountCents: 0,
  minimumPriceApplied: false,
  totalCents: 17660,
  costPriceCents: 9123,
  netProfitCents: 8537,
  realMarginPercent: 48,
  depositCents: 5298,
  balanceCents: 12362,
  timeSpentMinutes: 500,
  hourlyEarningsCents: 1024
}

const settings: QuotePdfSettings = {
  header: quoteHeaderExample,
  legalNotice: "Entreprise individuelle, dispensée d’immatriculation au RCS.",
  currency: "EUR",
  logo: null
}

describe("quotePdf", () => {
  it("holds the header, the client, the number, the dates, the lines, the totals, the terms and the approval box", () => {
    expect(quotePdf(quote, settings)).toEqual({
      fileName: "D-20261209-01.pdf",
      title: "Devis D-20261209-01",
      logo: null,
      company: {
        name: "Atelier Dupont 3D",
        lines: [
          "12 rue des Imprimeurs, 69002 Lyon",
          "SIRET 123 456 789 00012",
          "devis@atelier-dupont.fr",
          "04 72 00 00 00"
        ]
      },
      client: { name: "Garage Moreau", lines: ["3 place Carnot, 69002 Lyon"] },
      intro:
        "Émis le 9 déc. 2026, valable jusqu’au 8 janv. 2027. Objet : Supports de téléphone.",
      lines: [
        {
          id: 1,
          name: "phone-stand",
          quantity: 10,
          unitPrice: "17,66 €",
          total: "176,60 €"
        }
      ],
      totals: [
        { label: "Total HT", value: "176,60 €" },
        { label: "Acompte à la commande (30 %)", value: "52,98 €" },
        { label: "Solde à la livraison", value: "123,62 €" }
      ],
      terms: [
        "Délai de réalisation : 5 jours ouvrés.",
        "Conditions de paiement : acompte à la commande, solde à la livraison.",
        "Entreprise individuelle, dispensée d’immatriculation au RCS."
      ],
      approval: "Bon pour accord, date et signature :"
    })
  })

  it("shows the logo of the settings at the top of the header", () => {
    expect(quotePdf(quote, { ...settings, logo: pngLogoDataUrl }).logo).toBe(
      pngLogoDataUrl
    )
  })

  it("never holds the cost price, its detail, the margin or the profit", () => {
    const pdf = quotePdf(quote, settings)
    const text = JSON.stringify(pdf)

    for (const word of [/co[uû]t/i, /marge/i, /b[ée]n[ée]fice/i, /gain/i])
      expect(text).not.toMatch(word)
    // Cost price, net profit, labor and fixed costs amounts.
    for (const amount of ["91,23", "85,37", "75,43", "8,40", "10,24"])
      expect(text).not.toContain(amount)
    expect(Object.keys(pdf.lines[0] ?? {}).sort()).toEqual([
      "id",
      "name",
      "quantity",
      "total",
      "unitPrice"
    ])
  })

  it("shows the subtotal, the rush surcharge and the discount when there are some", () => {
    const adjusted: QuoteView = {
      ...quote,
      rushSurchargePercent: 20,
      discountPercent: 10,
      rushSurchargeCents: 3532,
      discountCents: 2119,
      totalCents: 19073,
      depositCents: 5722,
      balanceCents: 13351
    }

    expect(quotePdf(adjusted, settings).totals).toEqual([
      { label: "Sous-total HT", value: "176,60 €" },
      { label: "Majoration urgence (20 %)", value: "35,32 €" },
      { label: "Remise (10 %)", value: "− 21,19 €" },
      { label: "Total HT", value: "190,73 €" },
      { label: "Acompte à la commande (30 %)", value: "57,22 €" },
      { label: "Solde à la livraison", value: "133,51 €" }
    ])
  })

  it("has no line for a rush surcharge or a discount of 0", () => {
    const rushed = quotePdf(
      { ...quote, rushSurchargePercent: 20, rushSurchargeCents: 3532 },
      settings
    ).totals.map((total) => total.label)
    const discounted = quotePdf(
      { ...quote, discountPercent: 10, discountCents: 1766 },
      settings
    ).totals.map((total) => total.label)

    expect(rushed).toContain("Majoration urgence (20 %)")
    expect(rushed.some((label) => label.startsWith("Remise"))).toBe(false)
    expect(discounted).toContain("Remise (10 %)")
    expect(discounted.some((label) => label.startsWith("Majoration"))).toBe(
      false
    )
    expect(
      quotePdf(quote, settings).totals.map((total) => total.label)
    ).toEqual([
      "Total HT",
      "Acompte à la commande (30 %)",
      "Solde à la livraison"
    ])
  })

  it("shows the minimum price when it makes the total", () => {
    const minimum: QuoteView = {
      ...quote,
      minimumPriceCents: 20000,
      minimumPriceApplied: true,
      totalCents: 20000,
      depositCents: 6000,
      balanceCents: 14000
    }

    expect(quotePdf(minimum, settings).totals).toEqual([
      { label: "Sous-total HT", value: "176,60 €" },
      { label: "Minimum de commande", value: "200,00 €" },
      { label: "Total HT", value: "200,00 €" },
      { label: "Acompte à la commande (30 %)", value: "60,00 €" },
      { label: "Solde à la livraison", value: "140,00 €" }
    ])
  })

  it("leaves out the header fields, the address and the legal notices never entered", () => {
    const pdf = quotePdf(
      { ...quote, clientAddress: null },
      {
        header: {
          companyName: null,
          companyAddress: null,
          companySiret: null,
          senderEmail: null,
          companyPhone: "04 72 00 00 00"
        },
        legalNotice: null,
        currency: "EUR",
        logo: null
      }
    )

    expect(pdf.company).toEqual({ name: null, lines: ["04 72 00 00 00"] })
    expect(pdf.client.lines).toEqual([])
    expect(pdf.terms).toEqual([
      "Délai de réalisation : 5 jours ouvrés.",
      "Conditions de paiement : acompte à la commande, solde à la livraison."
    ])
  })

  it("shows a line of a catalog product by its name and price only", () => {
    const fromProduct: QuoteView = {
      ...quote,
      lines: quote.lines.map((line) => ({
        ...line,
        name: "Silencieux",
        fromProduct: true,
        laborEditable: false
      }))
    }

    expect(quotePdf(fromProduct, settings).lines).toEqual([
      {
        id: 1,
        name: "Silencieux",
        quantity: 10,
        unitPrice: "17,66 €",
        total: "176,60 €"
      }
    ])
  })

  it("shows the amounts in the currency of the settings", () => {
    const pdf = quotePdf(quote, { ...settings, currency: "CHF" })

    expect(pdf.lines[0]?.unitPrice).toBe("17,66 CHF")
    expect(pdf.totals[0]).toEqual({ label: "Total HT", value: "176,60 CHF" })
  })
})

describe("getQuotePdf", () => {
  beforeEach(async () => {
    resetQuotesFake()
    resetSettingsFake({
      ...laborRatesExample,
      ...electricityExample,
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
      []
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

  it("prepares the PDF of a quote with the header and the legal notices of the settings", async () => {
    const quote = await run(getQuote("D-20261209-01"))
    const pdf = await run(getQuotePdf("D-20261209-01"))

    expect(pdf).toEqual(
      quotePdf(quote!, {
        header: quoteHeaderExample,
        legalNotice: quoteDefaultsExample.legalNotice,
        currency: "EUR",
        logo: null
      })
    )
    expect(pdf?.company.name).toBe("Atelier Dupont 3D")
    expect(pdf?.terms).toContain(quoteDefaultsExample.legalNotice)

    const file = await run(getQuotePdfFile("D-20261209-01"))
    expect(file?.fileName).toBe("D-20261209-01.pdf")
    expect(Buffer.from(file!.bytes.subarray(0, 5)).toString("latin1")).toBe(
      "%PDF-"
    )
  })

  it("prepares and renders the PDF with the logo of the settings", async () => {
    await runResult(
      saveCompanyLogo(logoFile(pngLogoBytes, "logo.png", "image/png"))
    )

    expect((await run(getQuotePdf("D-20261209-01")))?.logo).toBe(pngLogoDataUrl)
    const file = await run(getQuotePdfFile("D-20261209-01"))
    expect(Buffer.from(file!.bytes).toString("latin1")).toMatch(
      /\/Subtype \/Image/
    )
  })

  it("renders the PDF without the logo when the logo saved cannot be read", async () => {
    // Saved before the server checked that a logo decodes (issue #227).
    await run(
      writeCompanyLogo({ bytes: corruptPngLogoBytes, mimeType: "image/png" })
    )

    const file = await run(getQuotePdfFile("D-20261209-01"))

    expect(Buffer.from(file!.bytes.subarray(0, 5)).toString("latin1")).toBe(
      "%PDF-"
    )
    expect(Buffer.from(file!.bytes).toString("latin1")).not.toMatch(
      /\/Subtype \/Image/
    )
  })

  // The header and the legal notices of the settings when the quote was sent.
  const kept = {
    header: {
      companyName: "Atelier Dupont 3D",
      companyAddress: "12 rue des Imprimeurs, 69002 Lyon",
      companySiret: "123 456 789 00012",
      senderEmail: "devis@atelier-dupont.fr",
      companyPhone: "04 72 00 00 00"
    },
    legalNotice: "Mentions gardées à l’envoi."
  }

  // The settings changed after the quote was sent.
  const changeSettings = () =>
    run(
      Effect.gen(function* () {
        yield* saveQuoteHeader({
          ...quoteHeaderExample,
          companyName: "Atelier Martin 3D",
          companyAddress: "5 quai Saint-Antoine, 69002 Lyon"
        })
        yield* saveQuoteDefaults({
          ...quoteDefaultsExample,
          legalNotice: "Nouvelles mentions des réglages."
        })
      })
    )

  it("keeps on a sent, accepted, declined or cancelled quote the header and the legal notices kept when it was sent", async () => {
    await run(markQuoteSent(1, new Date("2026-12-10T08:30:00Z"), kept, null))
    await changeSettings()

    for (const status of [
      "sent",
      "accepted",
      "declined",
      "cancelled"
    ] as const) {
      setFakeQuoteStatus(1, status)
      const pdf = await run(getQuotePdf("D-20261209-01"))

      expect(pdf?.company).toEqual({
        name: "Atelier Dupont 3D",
        lines: [
          "12 rue des Imprimeurs, 69002 Lyon",
          "SIRET 123 456 789 00012",
          "devis@atelier-dupont.fr",
          "04 72 00 00 00"
        ]
      })
      expect(pdf?.terms).toContain("Mentions gardées à l’envoi.")
      expect(pdf?.terms).not.toContain("Nouvelles mentions des réglages.")
    }
  })

  it("follows the settings on a draft", async () => {
    await changeSettings()

    const pdf = await run(getQuotePdf("D-20261209-01"))

    expect(pdf?.company.name).toBe("Atelier Martin 3D")
    expect(pdf?.terms).toContain("Nouvelles mentions des réglages.")
  })

  it("follows the settings on the draft copy of a modified quote", async () => {
    await run(markQuoteSent(1, new Date("2026-12-10T08:30:00Z"), kept, null))
    const copy = await run(Effect.orDie(reviseQuote("D-20261209-01")))
    await changeSettings()

    const pdf = await run(getQuotePdf(copy))

    expect(pdf?.company.name).toBe("Atelier Martin 3D")
    expect(pdf?.terms).toContain("Nouvelles mentions des réglages.")
    expect(pdf?.terms).not.toContain("Mentions gardées à l’envoi.")
  })

  it("follows the settings on a quote sent before its header was kept", async () => {
    setFakeQuoteStatus(1, "sent")
    await changeSettings()

    const pdf = await run(getQuotePdf("D-20261209-01"))

    expect(pdf?.company.name).toBe("Atelier Martin 3D")
    expect(pdf?.terms).toContain("Nouvelles mentions des réglages.")
  })

  const pngLogo = { bytes: pngLogoBytes, mimeType: "image/png" }
  const pdfLogo = async (number: string) =>
    (await run(getQuotePdf(number)))?.logo

  it("keeps on a sent quote the logo it was sent with, whatever the settings say since", async () => {
    await run(markQuoteSent(1, new Date("2026-12-10T08:30:00Z"), kept, pngLogo))
    await runResult(saveCompanyLogo(logoFile(jpegLogoBytes, "new.jpg")))

    expect(await pdfLogo("D-20261209-01")).toBe(pngLogoDataUrl)
    const file = await run(getQuotePdfFile("D-20261209-01"))
    expect(Buffer.from(file!.bytes).toString("latin1")).not.toMatch(
      /\/Filter \/DCTDecode/
    )

    await run(removeCompanyLogo)
    expect(await pdfLogo("D-20261209-01")).toBe(pngLogoDataUrl)
  })

  it("keeps no logo on a quote sent without one, even once a logo is chosen", async () => {
    await run(markQuoteSent(1, new Date("2026-12-10T08:30:00Z"), kept, null))
    await runResult(saveCompanyLogo(logoFile(pngLogoBytes, "logo.png")))

    expect(await pdfLogo("D-20261209-01")).toBeNull()
  })

  it("follows the logo of the settings on the draft copy of a modified quote", async () => {
    await run(markQuoteSent(1, new Date("2026-12-10T08:30:00Z"), kept, pngLogo))
    const copy = await run(Effect.orDie(reviseQuote("D-20261209-01")))
    await runResult(saveCompanyLogo(logoFile(jpegLogoBytes, "new.jpg")))

    expect(await pdfLogo(copy)).toBe(jpegLogoDataUrl)
  })

  it("follows the logo of the settings on a quote sent before its header was kept", async () => {
    setFakeQuoteStatus(1, "sent")
    await runResult(saveCompanyLogo(logoFile(jpegLogoBytes, "new.jpg")))

    expect(await pdfLogo("D-20261209-01")).toBe(jpegLogoDataUrl)
  })

  it("finds no PDF for an unknown number", async () => {
    expect(await run(getQuotePdf("D-20261209-02"))).toBeUndefined()
  })

  it("finds no PDF for a number longer than a quote number", async () => {
    expect(await run(getQuotePdf("D-".padEnd(21, "0")))).toBeUndefined()
  })

  it("finds no file for an unknown number", async () => {
    expect(await run(getQuotePdfFile("D-20261209-02"))).toBeUndefined()
  })
})
