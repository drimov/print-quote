import { Data, DateTime, Effect } from "effect"

import {
  getQuote as readQuote,
  markQuoteSent as saveQuoteSent,
  type PdfLogo,
  type SentPdfHeader
} from "@/data/quotes.repository"
import { Mailer } from "@/lib/mailer"
import { renderQuotePdf } from "@/lib/quote-pdf-document"
import type { QuoteEmailFields } from "@/services/quote-email.validator"
import { pdfHeader, quotePdf } from "@/services/quote-pdf.service"
import {
  getQuote,
  parseQuoteNumber,
  QuoteNotDraft,
  today
} from "@/services/quotes.service"
import {
  getCompanyLogoFile,
  getQuoteSettings,
  pdfLogoDataUrl
} from "@/services/settings.service"

// The settings have no sender address: the email cannot leave until the
// printer enters one (INTENT.md, Réglages, En-tête du devis PDF).
export class MissingSenderEmail extends Data.TaggedError(
  "MissingSenderEmail"
)<{}> {}

// The draft's end of validity is already past: sent, it would be cancelled at
// once and could never be accepted (INTENT.md, Cycle de vie). The printer
// lengthens its validity first.
export class DraftExpired extends Data.TaggedError("DraftExpired")<{}> {}

// Whether the quotes can be emailed: without any email configured, the screen
// offers « Marquer envoyé » instead of « Envoyer au client ».
export const emailEnabled = Effect.gen(function* () {
  return (yield* Mailer).enabled
})

// The draft to send, its row and the settings of the moment, once the email
// configuration is the one this path expects: one path per configuration.
const draftToSend = (number: string, withEmail: boolean) =>
  Effect.gen(function* () {
    const mailer = yield* Mailer
    if (mailer.enabled !== withEmail)
      return yield* Effect.die(
        new Error(`Email sending is ${mailer.enabled ? "enabled" : "disabled"}`)
      )
    const parsed = parseQuoteNumber(number)
    const row = parsed && (yield* readQuote(parsed.issuedOn, parsed.dayNumber))
    const quote = yield* getQuote(number)
    if (!row || !quote)
      return yield* Effect.die(new Error(`No quote ${number}`))
    if (quote.status !== "draft") return yield* new QuoteNotDraft()
    // Its last valid day is the end of validity.
    if (quote.validUntil < (yield* today).day) return yield* new DraftExpired()
    const settings = yield* getQuoteSettings
    return { mailer, row, quote, settings }
  })

// Marks the quote sent at this moment, with the header, the logo and the legal
// notices of its PDF, kept on the quote with its status: its PDF no longer changes
// (INTENT.md, Cycle de vie). The status is checked again by the update: a
// quote changed in between is kept.
const saveSent = (
  id: number,
  sentPdfHeader: SentPdfHeader,
  sentLogo: PdfLogo | null
) =>
  Effect.gen(function* () {
    const sentAt = DateTime.toDateUtc(yield* DateTime.now)
    const updated = yield* saveQuoteSent(id, sentAt, sentPdfHeader, sentLogo)
    if (!updated) return yield* new QuoteNotDraft()
  })

// Sends a draft to its client (INTENT.md, Envoi au client): from the sender
// address of the settings, with the subject and the message of the printer
// and the PDF attached; then the quote is sent. An email that does not leave
// fails with MailNotSent and the quote stays a draft, to try again. Gives
// back where the email went.
export const sendQuote = (number: string, email: QuoteEmailFields) =>
  Effect.gen(function* () {
    const { mailer, row, quote, settings } = yield* draftToSend(number, true)
    const { companyName, senderEmail } = settings.header
    if (!senderEmail) return yield* new MissingSenderEmail()
    const sentPdfHeader = pdfHeader(settings)
    const logo = yield* getCompanyLogoFile
    const pdf = quotePdf(quote, {
      ...sentPdfHeader,
      currency: settings.currencyAndTimeZone.currency,
      logo: yield* pdfLogoDataUrl(logo)
    })
    const content = yield* Effect.promise(() => renderQuotePdf(pdf))
    yield* mailer.send({
      from: { name: companyName, address: senderEmail },
      to: quote.clientEmail,
      subject: email.subject,
      text: email.message,
      attachments: [
        { filename: pdf.fileName, content, contentType: "application/pdf" }
      ]
    })
    yield* saveSent(row.id, sentPdfHeader, logo ?? null)
    return { to: quote.clientEmail }
  })

// Without any email configured (issue #216): the printer downloads the PDF,
// sends it himself, then marks the draft sent, as an email would.
export const markQuoteSent = (number: string) =>
  Effect.gen(function* () {
    const { row, settings } = yield* draftToSend(number, false)
    const logo = yield* getCompanyLogoFile
    yield* saveSent(row.id, pdfHeader(settings), logo ?? null)
  })
