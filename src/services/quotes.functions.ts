import { createServerFn } from "@tanstack/react-start"

import { clientIdValidator } from "@/services/clients.validator"
import {
  adjustQuote,
  createProductQuote,
  createQuote,
  getQuote,
  listClientQuotes,
  listQuotes
} from "@/services/quotes.service"
import {
  adjustQuoteValidator,
  newProductQuoteValidator,
  newQuoteValidator,
  quoteNumberValidator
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

// Every quote, in the tab of its status.
export const listQuotesFn = createServerFn({ method: "GET" }).handler(() =>
  run(listQuotes)
)

// A client's quotes, the latest first.
export const listClientQuotesFn = createServerFn({ method: "GET" })
  .validator(clientIdValidator)
  .handler(({ data }) => run(listClientQuotes(data.id)))
