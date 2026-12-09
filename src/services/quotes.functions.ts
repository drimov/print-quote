import { createServerFn } from "@tanstack/react-start"

import { createQuote, getQuote } from "@/services/quotes.service"
import {
  newQuoteValidator,
  quoteNumberValidator
} from "@/services/quotes.validator"
import { run } from "@/services/runtime"

// Creates a draft quote for a one-off part; gives back its number.
export const createQuoteFn = createServerFn({ method: "POST" })
  .validator(newQuoteValidator)
  .handler(({ data }) => run(createQuote(data)))

// A quote ready to show; null when there is none with this number.
export const getQuoteFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(async ({ data }) => (await run(getQuote(data.number))) ?? null)
