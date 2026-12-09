import { describe, expect, it } from "vite-plus/test"

import {
  printable,
  printablePdf,
  renderQuotePdf
} from "@/lib/quote-pdf-document"
import {
  jpegLogoDataUrl,
  pngLogoDataUrl
} from "@/services/__tests__/logo-fixtures"
import type { QuotePdf } from "@/services/quote-pdf.service"

// A quote with every part of the PDF: header, adjustments, legal notices.
const pdf: QuotePdf = {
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
    { label: "Sous-total HT", value: "176,60 €" },
    { label: "Majoration urgence (20 %)", value: "35,32 €" },
    { label: "Remise (10 %)", value: "− 21,19 €" },
    { label: "Total HT", value: "190,73 €" },
    { label: "Acompte à la commande (30 %)", value: "57,22 €" },
    { label: "Solde à la livraison", value: "133,51 €" }
  ],
  terms: [
    "Délai de réalisation : 5 jours ouvrés.",
    "Conditions de paiement : acompte à la commande, solde à la livraison.",
    "Entreprise individuelle, dispensée d’immatriculation au RCS."
  ],
  approval: "Bon pour accord, date et signature :"
}

describe("renderQuotePdf", () => {
  it("renders the PDF of a quote as a PDF file", async () => {
    const file = await renderQuotePdf(pdf)

    expect(new TextDecoder().decode(file.slice(0, 5))).toBe("%PDF-")
    expect(file.length).toBeGreaterThan(1000)
    expect(Buffer.from(file).toString("latin1")).not.toMatch(
      /\/Subtype \/Image/
    )
  })

  it("draws the logo of the header as an image", async () => {
    const file = await renderQuotePdf({ ...pdf, logo: pngLogoDataUrl })

    expect(Buffer.from(file).toString("latin1")).toMatch(/\/Subtype \/Image/)
  })

  it("draws a JPEG logo too", async () => {
    const file = await renderQuotePdf({ ...pdf, logo: jpegLogoDataUrl })

    expect(Buffer.from(file).toString("latin1")).toMatch(/\/Filter \/DCTDecode/)
  })
})

describe("printable", () => {
  it("keeps the Windows-1252 characters", () => {
    expect(printable("Café « Noël » – 12 € œuvre ’")).toBe(
      "Café « Noël » – 12 € œuvre ’"
    )
  })

  it("turns the minus sign into a hyphen", () => {
    expect(printable("− 21,19 €")).toBe("- 21,19 €")
  })

  it("replaces a character outside Windows-1252 by its base letter, else by a question mark", () => {
    expect(printable("Ćmę Žižek")).toBe("Cme Žižek")
    expect(printable("株式会社 😀")).toBe("???? ?")
  })

  it("composes decomposed accents instead of turning the mark into a question mark", () => {
    expect(printable("Cafe\u0301")).toBe("Café")
    expect(printable("E\u0301ric")).toBe("Éric")
    expect(printable("c\u0301")).toBe("c")
  })

  it("renders a quote whose free texts hold such characters", async () => {
    const file = await renderQuotePdf({
      ...pdf,
      client: { name: "Łukasz 株式会社", lines: ["😀"] },
      lines: [{ ...pdf.lines[0], name: "Zażółć" }]
    })

    expect(new TextDecoder().decode(file.slice(0, 5))).toBe("%PDF-")
  })

  it("makes every text field of the PDF printable", () => {
    const dirty = (text: string) => `${text} 株ć−`
    const result = printablePdf({
      ...pdf,
      title: dirty(pdf.title),
      company: { name: dirty("Atelier"), lines: pdf.company.lines.map(dirty) },
      client: { name: dirty("Client"), lines: ["😀"] },
      intro: dirty(pdf.intro),
      lines: [
        {
          ...pdf.lines[0],
          name: dirty("n"),
          unitPrice: dirty("1"),
          total: dirty("2")
        }
      ],
      totals: pdf.totals.map((t) => ({
        label: dirty(t.label),
        value: dirty(t.value)
      })),
      terms: pdf.terms.map(dirty),
      approval: dirty(pdf.approval)
    })
    const clean = (text: string) => `${text.replace("−", "-")} ?c-`

    expect(result).toEqual({
      ...pdf,
      title: clean(pdf.title),
      company: { name: clean("Atelier"), lines: pdf.company.lines.map(clean) },
      client: { name: clean("Client"), lines: ["?"] },
      intro: clean(pdf.intro),
      lines: [
        {
          ...pdf.lines[0],
          name: clean("n"),
          unitPrice: clean("1"),
          total: clean("2")
        }
      ],
      totals: pdf.totals.map((t) => ({
        label: clean(t.label),
        value: clean(t.value)
      })),
      terms: pdf.terms.map(clean),
      approval: clean(pdf.approval)
    })
  })
})
