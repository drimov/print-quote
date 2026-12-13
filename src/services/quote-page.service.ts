import { Effect } from "effect"

import { getQuotePrints } from "@/services/prints.service"
import { emailEnabled } from "@/services/quote-email.service"
import { getQuotePdf } from "@/services/quote-pdf.service"
import { getQuote, listQuoteChoices } from "@/services/quotes.service"

// The page of the quote of this number: the quote, its PDF and its prints,
// each null when there is no such quote; the choices of its draft; whether it
// can be emailed. Read concurrently, so that the page loads in one request.
export const getQuotePage = (number: string) =>
  Effect.all(
    {
      quote: Effect.map(getQuote(number), (quote) => quote ?? null),
      pdf: Effect.map(getQuotePdf(number), (pdf) => pdf ?? null),
      choices: listQuoteChoices,
      prints: Effect.map(getQuotePrints(number), (prints) => prints ?? null),
      emailEnabled
    },
    { concurrency: "unbounded" }
  )
