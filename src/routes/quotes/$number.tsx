import { createFileRoute, notFound } from "@tanstack/react-router"

import { QuoteDetailScreen } from "@/routes/quotes/-components/quote-detail-screen"
import {
  deletePrintFn,
  getQuotePrintsFn,
  recordPrintFn
} from "@/services/prints.functions"
import type { PrintFields } from "@/services/prints.validator"
import {
  getEmailEnabledFn,
  markQuoteSentFn,
  sendQuoteFn
} from "@/services/quote-email.functions"
import type { QuoteEmailFields } from "@/services/quote-email.validator"
import { getQuotePdfFn } from "@/services/quote-pdf.functions"
import {
  adjustQuoteFn,
  decideQuoteFn,
  deleteQuoteFn,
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
    const [quote, pdf, choices, prints, emailEnabled] = await Promise.all([
      getQuoteFn({ data }),
      getQuotePdfFn({ data }),
      listQuoteChoicesFn(),
      getQuotePrintsFn({ data }),
      getEmailEnabledFn()
    ])
    if (!quote || !pdf || !prints) throw notFound()
    return { quote, pdf, choices, prints, emailEnabled }
  },
  component: QuoteDetail
})

function QuoteDetail() {
  const { quote, pdf, choices, prints, emailEnabled } = Route.useLoaderData()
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
      // Without any email configured, the draft is marked sent instead.
      markQuoteSent={emailEnabled ? undefined : markQuoteSent}
      reviseQuote={reviseQuote}
      decideQuote={decideQuote}
      deleteQuote={deleteQuote}
      prints={prints}
      recordPrint={recordPrint}
      deletePrint={deletePrint}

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

const markQuoteSent = (number: string) => markQuoteSentFn({ data: { number } })

const reviseQuote = (number: string) => reviseQuoteFn({ data: { number } })
const decideQuote = (number: string, decision: QuoteDecision) =>
  decideQuoteFn({ data: { number, decision } })

const recordPrint = (number: string, fields: PrintFields) =>
  recordPrintFn({ data: { number, ...fields } })
const deleteQuote = (number: string) => deleteQuoteFn({ data: { number } })

const deletePrint = (number: string, printId: number) =>
  deletePrintFn({ data: { number, printId } })

const recalculateQuote = (number: string) =>
  recalculateQuoteFn({ data: { number } })
