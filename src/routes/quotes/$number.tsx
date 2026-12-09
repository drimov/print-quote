import { createFileRoute, notFound } from "@tanstack/react-router"

import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import { sendQuoteFn } from "@/services/quote-email.functions"
import type { QuoteEmailFields } from "@/services/quote-email.validator"
import { getQuotePdfFn } from "@/services/quote-pdf.functions"
import {
  adjustQuoteFn,
  decideQuoteFn,
  editQuoteFn,
  editQuoteLineFn,
  getQuoteFn,
  listQuoteChoicesFn,
  recalculateQuoteFn,
  reviseQuoteFn,
  setLineMinutesFn
} from "@/services/quotes.functions"
import type { QuoteDecision } from "@/services/quotes.service"
import {
  quoteSearch,
  type LaborMinutesFields,
  type QuoteAdjustmentsFields,
  type QuoteDetailsFields,
  type QuoteLineChangesFields
} from "@/services/quotes.validator"

export const Route = createFileRoute("/quotes/$number")({
  // The line to open, the one just added to the quote.
  validateSearch: quoteSearch,
  loader: async ({ params }) => {
    // A number is 20 characters at most: a longer one is no quote.
    if (params.number.length > 20) throw notFound()
    const data = { number: params.number }
    const [quote, pdf, choices] = await Promise.all([
      getQuoteFn({ data }),
      getQuotePdfFn({ data }),
      listQuoteChoicesFn()
    ])
    if (!quote || !pdf) throw notFound()
    return { quote, pdf, choices }
  },
  component: QuoteDetail
})

function QuoteDetail() {
  const { quote, pdf, choices } = Route.useLoaderData()
  const { line } = Route.useSearch()
  return (
    <QuoteDetailScreen
      key={quote.quoteNumber}
      quote={quote}
      selectedLineId={line}
      pdf={pdf}
      choices={choices}
      adjustQuote={adjustQuote}
      editQuote={editQuote}
      editQuoteLine={editQuoteLine}
      setLineMinutes={setLineMinutes}
      sendQuote={sendQuote}
      reviseQuote={reviseQuote}
      decideQuote={decideQuote}
      recalculateQuote={recalculateQuote}
    />
  )
}

const adjustQuote = (number: string, adjustments: QuoteAdjustmentsFields) =>
  adjustQuoteFn({ data: { number, ...adjustments } })

const editQuote = (number: string, details: QuoteDetailsFields) =>
  editQuoteFn({ data: { number, ...details } })

const editQuoteLine = (
  number: string,
  lineId: number,
  changes: QuoteLineChangesFields
) => editQuoteLineFn({ data: { number, lineId, ...changes } })

const setLineMinutes = (
  number: string,
  lineId: number,
  minutes: LaborMinutesFields
) => setLineMinutesFn({ data: { number, lineId, ...minutes } })

const sendQuote = (number: string, email: QuoteEmailFields) =>
  sendQuoteFn({ data: { number, ...email } })

const reviseQuote = (number: string) => reviseQuoteFn({ data: { number } })
const decideQuote = (number: string, decision: QuoteDecision) =>
  decideQuoteFn({ data: { number, decision } })
const recalculateQuote = (number: string) =>
  recalculateQuoteFn({ data: { number } })
