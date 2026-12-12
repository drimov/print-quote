import { createServerFn } from "@tanstack/react-start"

import { getQuotePage } from "@/services/quote-page.service"
import {
  addProductQuoteLine,
  addQuoteLine,
  adjustQuote,
  createProductQuote,
  createQuote,
  decideQuote,
  deleteQuote,
  editQuote,
  editQuoteLine,
  getNewQuotePage,
  listQuotes,
  recalculateQuote,
  reviseQuote,
  setLineMinutes
} from "@/services/quotes.service"
import {
  addProductQuoteLineValidator,
  addQuoteLineValidator,
  adjustQuoteValidator,
  decideQuoteValidator,
  editQuoteLineValidator,
  editQuoteValidator,
  newProductQuoteValidator,
  newQuotePageValidator,
  newQuoteValidator,
  quoteNumberValidator,
  setLineMinutesValidator
} from "@/services/quotes.validator"
import { toResult } from "@/services/result"
import { run } from "@/services/runtime"

// Creates a draft quote for a one-off part; gives back its number, or the tag of a missing rate.
export const createQuoteFn = createServerFn({ method: "POST" })
  .validator(newQuoteValidator)
  .handler(({ data }) => run(toResult(createQuote(data))))

// Creates a draft quote for a product of the catalog; gives back its number,
// or the tag of a missing rate.
export const createProductQuoteFn = createServerFn({ method: "POST" })
  .validator(newProductQuoteValidator)
  .handler(({ data }) => run(toResult(createProductQuote(data))))

// The page of a quote, in one request: the quote, its PDF and its prints,
// each null when there is none with this number.
export const getQuotePageFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(({ data }) => run(getQuotePage(data.number)))

// The new quote page, in one request: the clients and the products to choose
// from, and the draft a piece is added to, null when there is none with this
// number.
export const getNewQuotePageFn = createServerFn({ method: "GET" })
  .validator(newQuotePageValidator)
  .handler(({ data }) => run(getNewQuotePage(data.quote)))

// Saves the adjustments of a draft; a quote that is no longer a draft gives
// back the error's tag.
export const adjustQuoteFn = createServerFn({ method: "POST" })
  .validator(adjustQuoteValidator)
  .handler(({ data: { number, ...adjustments } }) =>
    run(toResult(adjustQuote(number, adjustments)))
  )

// Changes the client and the subject of a draft; a quote that is no longer a
// draft gives back the error's tag.
export const editQuoteFn = createServerFn({ method: "POST" })
  .validator(editQuoteValidator)
  .handler(({ data: { number, ...details } }) =>
    run(toResult(editQuote(number, details)))
  )

// Changes the spool, the printer, the other costs, the quantity and the real
// margin of a line of a draft; gives back whether it was priced again, or
// the tag of a quote no longer a draft or of a missing rate.
export const editQuoteLineFn = createServerFn({ method: "POST" })
  .validator(editQuoteLineValidator)
  .handler(({ data: { number, lineId, ...changes } }) =>
    run(toResult(editQuoteLine(number, lineId, changes)))
  )

// Changes the labor minutes of a line of a draft.
export const setLineMinutesFn = createServerFn({ method: "POST" })
  .validator(setLineMinutesValidator)
  .handler(({ data: { number, lineId, ...minutes } }) =>
    run(toResult(setLineMinutes(number, lineId, minutes)))
  )

// Adds a one-off part to a draft; gives back the line's id, or the tag of a
// quote no longer a draft or of a missing rate.
export const addQuoteLineFn = createServerFn({ method: "POST" })
  .validator(addQuoteLineValidator)
  .handler(({ data: { number, ...input } }) =>
    run(toResult(addQuoteLine(number, input)))
  )

// Adds a product of the catalog to a draft; gives back the line's id, or the
// tag of a quote no longer a draft or of a missing rate.
export const addProductQuoteLineFn = createServerFn({ method: "POST" })
  .validator(addProductQuoteLineValidator)
  .handler(({ data: { number, ...input } }) =>
    run(toResult(addProductQuoteLine(number, input)))
  )

// Every quote, in the tab of its status.
export const listQuotesFn = createServerFn({ method: "GET" }).handler(() =>
  run(listQuotes)
)

// Modifies a sent quote: cancels it and copies it into a draft; gives back the
// draft's number, or the tag of a quote no longer sent.
export const reviseQuoteFn = createServerFn({ method: "POST" })
  .validator(quoteNumberValidator)
  .handler(({ data }) => run(toResult(reviseQuote(data.number))))
// Marks a sent quote accepted or declined; gives back the month of the
// decision, or the tag of a quote no longer sent.
export const decideQuoteFn = createServerFn({ method: "POST" })
  .validator(decideQuoteValidator)
  .handler(({ data: { number, decision } }) =>
    run(toResult(decideQuote(number, decision)))
  )

// Deletes a draft; a quote that is no longer a draft gives back the error's
// tag.
export const deleteQuoteFn = createServerFn({ method: "POST" })
  .validator(quoteNumberValidator)
  .handler(({ data }) => run(toResult(deleteQuote(data.number))))

// Recalculates a draft with the settings of the moment; gives back the tag of
// a quote no longer a draft or of a line that can no longer be priced.
export const recalculateQuoteFn = createServerFn({ method: "POST" })
  .validator(quoteNumberValidator)
  .handler(({ data }) => run(toResult(recalculateQuote(data.number))))
