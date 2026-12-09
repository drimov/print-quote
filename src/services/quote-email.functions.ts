import { createServerFn } from "@tanstack/react-start"

import { sendQuote } from "@/services/quote-email.service"
import { sendQuoteValidator } from "@/services/quote-email.validator"
import { toResult } from "@/services/result"
import { run } from "@/services/runtime"

// Sends a draft to its client with its PDF; gives back where the email went,
// or the tag of an email that did not leave, of a missing sender address or
// of a quote no longer a draft.
export const sendQuoteFn = createServerFn({ method: "POST" })
  .validator(sendQuoteValidator)
  .handler(({ data: { number, ...email } }) =>
    run(toResult(sendQuote(number, email)))
  )
