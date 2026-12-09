import { describe, expect, it } from "vite-plus/test"

import {
  checkQuoteEmail,
  sendQuoteValidator
} from "@/services/quote-email.validator"

const email = {
  subject: "Devis D-20261209-01 : Supports de téléphone",
  message: "Bonjour,\n\nVous trouverez ci-joint notre devis."
}

const subjectMessage = "L’objet est obligatoire, 200 caractères au plus."
const messageMessage = "Le message est obligatoire, 2 000 caractères au plus."

const errorsOf = (input: unknown) => {
  const result = checkQuoteEmail(input)
  return result.ok ? {} : result.errors
}

describe("checkQuoteEmail", () => {
  it("accepts a subject and a message", () => {
    expect(checkQuoteEmail(email)).toEqual({ ok: true, value: email })
  })

  it("accepts a subject of 200 characters and a message of 2 000", () => {
    const longest = { subject: "a".repeat(200), message: "a".repeat(2000) }
    expect(checkQuoteEmail(longest)).toEqual({ ok: true, value: longest })
  })

  it("refuses an empty or blank subject, or one over 200 characters", () => {
    for (const subject of ["", "   ", "a".repeat(201)])
      expect(errorsOf({ ...email, subject })).toEqual({
        subject: subjectMessage
      })
  })

  it("refuses an empty or blank message, or one over 2 000 characters", () => {
    for (const message of ["", " \n ", "a".repeat(2001)])
      expect(errorsOf({ ...email, message })).toEqual({
        message: messageMessage
      })
  })
})

describe("sendQuoteValidator", () => {
  const validate = (input: unknown) =>
    sendQuoteValidator["~standard"].validate(input)

  it("takes the number of the quote with its email", () => {
    const input = { number: "D-20261209-01", ...email }
    expect(validate(input)).toEqual({ value: input })
  })

  it("refuses a number longer than a quote number", () => {
    const result = validate({ number: "D-".padEnd(21, "0"), ...email })
    expect(
      "issues" in result ? result.issues?.map((issue) => issue.path) : []
    ).toEqual([["number"]])
  })
})
