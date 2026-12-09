import { createFileRoute, notFound } from "@tanstack/react-router"

import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import {
  adjustQuoteFn,
  editQuoteFn,
  editQuoteLineFn,
  getQuoteFn,
  listQuoteChoicesFn,
  setLineMinutesFn
} from "@/services/quotes.functions"
import type {
  LaborMinutesFields,
  QuoteAdjustmentsFields,
  QuoteDetailsFields,
  QuoteLineChangesFields
} from "@/services/quotes.validator"

export const Route = createFileRoute("/quotes/$number")({
  loader: async ({ params }) => {
    // A number is 20 characters at most: a longer one is no quote.
    if (params.number.length > 20) throw notFound()
    const [quote, choices] = await Promise.all([
      getQuoteFn({ data: { number: params.number } }),
      listQuoteChoicesFn()
    ])
    if (!quote) throw notFound()
    return { quote, choices }
  },
  component: QuoteDetail
})

function QuoteDetail() {
  const { quote, choices } = Route.useLoaderData()
  return (
    <QuoteDetailScreen
      key={quote.quoteNumber}
      quote={quote}
      choices={choices}
      adjustQuote={adjustQuote}
      editQuote={editQuote}
      editQuoteLine={editQuoteLine}
      setLineMinutes={setLineMinutes}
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
