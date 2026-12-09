import { Effect } from "effect"

import {
  getQuote as readQuote,
  getSentLogo,
  type SentPdfHeader
} from "@/data/quotes.repository"
import {
  formatBusinessDays,
  formatCents,
  formatDay,
  formatPercent
} from "@/lib/format"
import { renderQuotePdf } from "@/lib/quote-pdf-document"
import {
  getQuote,
  parseQuoteNumber,
  type QuoteView
} from "@/services/quotes.service"
import { QUOTE_NUMBER_MAX_LENGTH } from "@/services/quotes.validator"
import {
  getCompanyLogo,
  getQuoteSettings,
  logoDataUrl,
  type QuoteSettingsView
} from "@/services/settings.service"

// A line of the PDF: what the client sees of a piece, its price only.
export type QuotePdfLine = {
  id: number
  name: string
  quantity: number
  unitPrice: string
  total: string
}

export type QuotePdfTotal = { label: string; value: string }

// What the PDF of a quote shows, ready to show (INTENT.md, Envoi au client):
// the header of the workshop, the client, the number, the dates and the
// subject, the lines, the totals, the terms and the approval box. It never
// holds a cost, the margin or the profit: no rendering of it can show them.
export type QuotePdf = {
  fileName: string
  title: string
  // The workshop's logo, a PNG or JPEG data URL, at the top of the header;
  // null without one.
  logo: string | null
  // The workshop's name, then each line of its header that was entered.
  company: { name: string | null; lines: string[] }
  client: { name: string; lines: string[] }
  // The dates and the subject.
  intro: string
  lines: QuotePdfLine[]
  totals: QuotePdfTotal[]
  // The lead time, the terms of payment, the legal notices.
  terms: string[]
  approval: string
}

// What the PDF takes from the settings: the header and the legal notices, kept
// on a quote when it is sent, the currency and the logo.
export type QuotePdfSettings = SentPdfHeader & {
  currency: string
  logo: string | null
}

// The header and the legal notices the PDF takes from these settings.
export function pdfHeader(settings: QuoteSettingsView): SentPdfHeader {
  const {
    companyName,
    companyAddress,
    companySiret,
    senderEmail,
    companyPhone
  } = settings.header
  return {
    header: {
      companyName,
      companyAddress,
      companySiret,
      senderEmail,
      companyPhone
    },
    legalNotice: settings.defaults.legalNotice
  }
}

// The values entered, without the empty ones.
const entered = (values: readonly (string | null)[]) =>
  values.filter((value): value is string => Boolean(value))

// The PDF of a quote: its lines at their price, then the subtotal when an
// adjustment or the minimum price changes the total, the rush surcharge and
// the discount when there are some, the minimum price when it makes the
// total, the total, the deposit and the balance.
export function quotePdf(
  quote: QuoteView,
  { header, legalNotice, currency, logo }: QuotePdfSettings
): QuotePdf {
  const money = (cents: number) => formatCents(cents, currency)
  const rushed = quote.rushSurchargePercent > 0
  const discounted = quote.discountPercent > 0
  const totals: QuotePdfTotal[] = [
    ...(rushed || discounted || quote.minimumPriceApplied
      ? [{ label: "Sous-total HT", value: money(quote.subtotalCents) }]
      : []),
    ...(rushed
      ? [
          {
            label: `Majoration urgence (${formatPercent(quote.rushSurchargePercent)})`,
            value: money(quote.rushSurchargeCents)
          }
        ]
      : []),
    ...(discounted
      ? [
          {
            label: `Remise (${formatPercent(quote.discountPercent)})`,
            value: `− ${money(quote.discountCents)}`
          }
        ]
      : []),
    ...(quote.minimumPriceApplied
      ? [
          {
            label: "Minimum de commande",
            value: money(quote.minimumPriceCents)
          }
        ]
      : []),
    { label: "Total HT", value: money(quote.totalCents) },
    {
      label: `Acompte à la commande (${formatPercent(quote.depositPercent)})`,
      value: money(quote.depositCents)
    },
    { label: "Solde à la livraison", value: money(quote.balanceCents) }
  ]
  return {
    fileName: `${quote.quoteNumber}.pdf`,
    title: `Devis ${quote.quoteNumber}`,
    logo,
    company: {
      name: header.companyName,
      lines: entered([
        header.companyAddress,
        header.companySiret && `SIRET ${header.companySiret}`,
        header.senderEmail,
        header.companyPhone
      ])
    },
    client: {
      name: quote.clientName,
      lines: entered([quote.clientAddress])
    },
    intro: `Émis le ${formatDay(quote.issuedOn)}, valable jusqu’au ${formatDay(quote.validUntil)}. Objet : ${quote.subject}.`,
    lines: quote.lines.map((line) => ({
      id: line.id,
      name: line.name,
      quantity: line.quantity,
      unitPrice: money(line.unitPriceCents),
      total: money(line.salePriceCents)
    })),
    totals,
    terms: entered([
      `Délai de réalisation : ${formatBusinessDays(quote.leadTimeBusinessDays)}.`,
      "Conditions de paiement : acompte à la commande, solde à la livraison.",
      legalNotice
    ]),
    approval: "Bon pour accord, date et signature :"
  }
}

// The PDF of the quote of this number, in the currency of the settings;
// undefined when there is no such quote. A quote sent shows the header and the
// legal notices and the logo kept when it was sent; a draft, or a quote sent
// before they were kept, those of the settings (INTENT.md, Cycle de vie).
export const getQuotePdf = (number: string) =>
  Effect.gen(function* () {
    // A number is 20 characters at most: a longer one is no quote.
    if (number.length > QUOTE_NUMBER_MAX_LENGTH) return undefined
    const quote = yield* getQuote(number)
    if (!quote) return undefined
    const parsed = parseQuoteNumber(number)
    const row = parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber))
    const settings = yield* getQuoteSettings
    return quotePdf(quote, {
      ...(row?.sentPdfHeader ?? pdfHeader(settings)),
      currency: settings.currencyAndTimeZone.currency,
      // A quote sent with its header keeps the logo it was sent with, or none.
      logo: row?.sentPdfHeader
        ? logoDataUrl(yield* getSentLogo(row.id))
        : yield* getCompanyLogo
    })
  })

// The PDF file of the quote of this number, named after it; undefined when
// there is no such quote. Server only: the renderer never reaches the browser.
export const getQuotePdfFile = (number: string) =>
  Effect.gen(function* () {
    const pdf = yield* getQuotePdf(number)
    if (!pdf) return undefined
    return {
      fileName: pdf.fileName,
      bytes: yield* Effect.promise(() => renderQuotePdf(pdf))
    }
  })
