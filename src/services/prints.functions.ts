import { createServerFn } from "@tanstack/react-start"

import {
  deletePrint,
  getQuotePrints,
  recordPrint
} from "@/services/prints.service"
import {
  deletePrintValidator,
  recordPrintValidator
} from "@/services/prints.validator"
import { quoteNumberValidator } from "@/services/quotes.validator"
import { toResult } from "@/services/result"
import { run } from "@/services/runtime"

// The prints of a quote and what its print dialog offers; null when there is
// no quote with this number.
export const getQuotePrintsFn = createServerFn({ method: "GET" })
  .validator(quoteNumberValidator)
  .handler(async ({ data }) => (await run(getQuotePrints(data.number))) ?? null)

// Records a print of an accepted quote; gives back the spool, the month and
// the cost of its failed prints, or the tag of a quote not accepted or of an
// archived spool.
export const recordPrintFn = createServerFn({ method: "POST" })
  .validator(recordPrintValidator)
  .handler(({ data: { number, ...input } }) =>
    run(toResult(recordPrint(number, input)))
  )

// Deletes a print recorded by mistake; gives back its spool and the grams
// given back to it.
export const deletePrintFn = createServerFn({ method: "POST" })
  .validator(deletePrintValidator)
  .handler(({ data }) => run(deletePrint(data.number, data.printId)))
