import { createServerFn } from "@tanstack/react-start"

import {
  emailEnabled,
  markQuoteSent,
  sendQuote
} from "@/services/quote-email.service"
import { sendQuoteValidator } from "@/services/quote-email.validator"
import { quoteNumberValidator } from "@/services/quotes.validator"
import { toResult } from "@/services/result"
import { run } from "@/services/runtime"

// Whether the quotes can be emailed (RESEND_API_KEY or SMTP_URL set, and
// EMAIL_ENABLED not false).
export const getEmailEnabledFn = createServerFn({ method: "GET" }).handler(() =>
  run(emailEnabled)
)

// Sends a draft to its client with its PDF; gives back where the email went,
// or the tag of an email that did not leave, of a missing sender address, of
// a quote no longer a draft or of a draft past its end of validity.
export const sendQuoteFn = createServerFn({ method: "POST" })
  .validator(sendQuoteValidator)
  .handler(({ data: { number, ...email } }) =>
    run(toResult(sendQuote(number, email)))
  )

// Without any email configured: marks a draft sent, its PDF sent by the
// printer himself; gives back nothing, or the tag of a quote no longer a
// draft or of a draft past its end of validity.
export const markQuoteSentFn = createServerFn({ method: "POST" })
  .validator(quoteNumberValidator)
  .handler(({ data }) => run(toResult(markQuoteSent(data.number))))
