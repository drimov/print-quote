import { createServerFn } from "@tanstack/react-start"

import { adjustQuote, createQuote, getQuote } from "@/services/quotes.service"
import {
  adjustQuoteValidator,
  newQuoteValidator,
  quoteNumberValidator
} from "@/services/quotes.validator"
import { toResult } from "@/services/result"
import { run } from "@/services/runtime"

// Creates a draft quote for a one-off part; gives back its number.
export const createQuoteFn = createServerFn({ method: "POST" })
  .validator(newQuoteValidator)
  .handler(({ data }) => run(createQuote(data)))

// A quote ready to show; null when there is none with this number.
export const getQuoteFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(async ({ data }) => (await run(getQuote(data.number))) ?? null)

// Saves the adjustments of a draft; a quote that is no longer a draft gives
// back the error's tag.
export const adjustQuoteFn = createServerFn({ method: "POST" })
  .validator(adjustQuoteValidator)
  .handler(({ data: { number, ...adjustments } }) =>
    run(toResult(adjustQuote(number, adjustments)))
  )
