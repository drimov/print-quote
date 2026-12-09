import { Data, DateTime, Effect } from "effect"

import { getQuote as readQuote, markQuoteSent } from "@/data/quotes.repository"
import { Mailer } from "@/lib/mailer"
import { renderQuotePdf } from "@/lib/quote-pdf-document"
import type { QuoteEmailFields } from "@/services/quote-email.validator"
import { pdfHeader, quotePdf } from "@/services/quote-pdf.service"
import {
  getQuote,
  parseQuoteNumber,
  QuoteNotDraft
} from "@/services/quotes.service"
import {
  getCompanyLogoFile,
  getQuoteSettings,
  logoDataUrl
} from "@/services/settings.service"

// The settings have no sender address: the email cannot leave until the
// printer enters one (INTENT.md, Réglages, En-tête du devis PDF).
export class MissingSenderEmail extends Data.TaggedError(
  "MissingSenderEmail"
)<{}> {}

// Sends a draft to its client (INTENT.md, Envoi au client): from the sender
// address of the settings, with the subject and the message of the printer
// and the PDF attached; then the quote is sent. An email that does not leave
// fails with MailNotSent and the quote stays a draft, to try again. Gives
// back where the email went.
export const sendQuote = (number: string, email: QuoteEmailFields) =>
  Effect.gen(function* () {
    const parsed = parseQuoteNumber(number)
    const row = parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber))
    const quote = yield* getQuote(number)
    if (!row || !quote)
      return yield* Effect.die(new Error(`No quote ${number}`))
    if (quote.status !== "draft") return yield* new QuoteNotDraft()
    const settings = yield* getQuoteSettings
    const { companyName, senderEmail } = settings.header
    if (!senderEmail) return yield* new MissingSenderEmail()
    // The header and the legal notices sent are kept on the quote with its
    // status: its PDF no longer changes (INTENT.md, Cycle de vie).
    const sentPdfHeader = pdfHeader(settings)
    const logo = yield* getCompanyLogoFile
    const pdf = quotePdf(quote, {
      ...sentPdfHeader,
      currency: settings.currencyAndTimeZone.currency,
      logo: logoDataUrl(logo)
    })
    const content = yield* Effect.promise(() => renderQuotePdf(pdf))
    const mailer = yield* Mailer
    yield* mailer.send({
      from: { name: companyName, address: senderEmail },
      to: quote.clientEmail,
      subject: email.subject,
      text: email.message,
      attachments: [
        { filename: pdf.fileName, content, contentType: "application/pdf" }
      ]
    })
    const sentAt = DateTime.toDateUtc(yield* DateTime.now)
    // The status is checked again by the update: a quote changed in between is kept.
    const updated = yield* markQuoteSent(
      row.id,
      sentAt,
      sentPdfHeader,
      logo ?? null
    )
    if (!updated) return yield* new QuoteNotDraft()
    return { to: quote.clientEmail }
  })
