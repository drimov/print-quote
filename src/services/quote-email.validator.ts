import { Schema } from "effect"

import { QUOTE_NUMBER_MAX_LENGTH } from "@/services/quotes.validator"
import { check } from "@/services/settings.validator"

// INTENT.md gives no length to the email: the subject holds the quote's
// (80 characters) after its number, the message as much as the legal notices.
export const EMAIL_SUBJECT_MAX_LENGTH = 200
export const EMAIL_MESSAGE_MAX_LENGTH = 2000

// Required, not only spaces, this many characters at most.
const filledText = (maxLength: number, message: string) =>
  Schema.String.check(
    Schema.isMinLength(1, { message }),
    Schema.isPattern(/\S/, { message }),
    Schema.isMaxLength(maxLength, { message })
  )

// The email of a quote, prefilled then changed by the printer (INTENT.md,
// Envoi au client): its subject and its message. It has no table: the email
// is sent, not kept.
export const quoteEmailSchema = Schema.Struct({
  subject: filledText(
    EMAIL_SUBJECT_MAX_LENGTH,
    "L’objet est obligatoire, 200 caractères au plus."
  ),
  message: filledText(
    EMAIL_MESSAGE_MAX_LENGTH,
    "Le message est obligatoire, 2 000 caractères au plus."
  )
})

export type QuoteEmailFields = typeof quoteEmailSchema.Type

const quoteEmailValidator = Schema.toStandardSchemaV1(quoteEmailSchema)

// Checks the email before sending it: the message of each refused field.
export const checkQuoteEmail = (input: unknown) =>
  check(quoteEmailValidator, input)

// The email of the quote of this number, sent by its screen.
export const sendQuoteValidator = Schema.toStandardSchemaV1(
  Schema.Struct({
    number: Schema.String.check(Schema.isMaxLength(QUOTE_NUMBER_MAX_LENGTH)),
    ...quoteEmailSchema.fields
  })
)
