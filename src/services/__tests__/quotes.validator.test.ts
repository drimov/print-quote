import { describe, expect, it } from "vite-plus/test"

import {
  checkNewProductQuote,
  checkNewQuote,
  type NewProductQuoteFields,
  type NewQuoteFields
} from "@/services/quotes.validator"

const quote: NewQuoteFields = {
  clientId: 1,
  subject: "phone-stand",
  slicedFileId: 1,
  spoolId: 1,
  printerId: 1,
  name: "phone-stand",
  quantity: 10,
  realMarginPercent: 50
}

const errorsOf = (input: unknown) => {
  const result = checkNewQuote(input)
  return result.ok ? {} : result.errors
}

const subjectMessage = "L’objet est obligatoire, 80 caractères au plus."
const nameMessage = "La désignation est obligatoire, 80 caractères au plus."
const quantityMessage = "La quantité va de 1 à 999, en nombre entier."
const marginMessage = "La marge réelle va de 0 à 95 %."

describe("checkNewQuote", () => {
  it("accepts a quote for a client, with a subject and its one-off part", () => {
    expect(checkNewQuote(quote)).toEqual({ ok: true, value: quote })
  })

  it("refuses an empty subject, or one made only of spaces", () => {
    expect(errorsOf({ ...quote, subject: "" })).toEqual({
      subject: subjectMessage
    })
    expect(errorsOf({ ...quote, subject: "   " })).toEqual({
      subject: subjectMessage
    })
  })

  it("accepts a subject of 80 characters and refuses one of 81", () => {
    expect(checkNewQuote({ ...quote, subject: "a".repeat(80) }).ok).toBe(true)
    expect(errorsOf({ ...quote, subject: "a".repeat(81) })).toEqual({
      subject: subjectMessage
    })
  })

  it("refuses an empty designation, or one of 81 characters", () => {
    expect(errorsOf({ ...quote, name: " " })).toEqual({ name: nameMessage })
    expect(checkNewQuote({ ...quote, name: "a".repeat(80) }).ok).toBe(true)
    expect(errorsOf({ ...quote, name: "a".repeat(81) })).toEqual({
      name: nameMessage
    })
  })

  it("accepts a quantity from 1 to 999 and refuses one outside", () => {
    expect(checkNewQuote({ ...quote, quantity: 1 }).ok).toBe(true)
    expect(checkNewQuote({ ...quote, quantity: 999 }).ok).toBe(true)
    for (const quantity of [0, 1000, -3]) {
      expect(errorsOf({ ...quote, quantity })).toEqual({
        quantity: quantityMessage
      })
    }
  })

  it("refuses a quantity that is not a whole number", () => {
    expect(errorsOf({ ...quote, quantity: 2.5 })).toHaveProperty("quantity")
  })

  it("accepts a real margin from 0 to 95 % and refuses one above", () => {
    expect(checkNewQuote({ ...quote, realMarginPercent: 0 }).ok).toBe(true)
    expect(checkNewQuote({ ...quote, realMarginPercent: 95 }).ok).toBe(true)
    expect(errorsOf({ ...quote, realMarginPercent: 96 })).toEqual({
      realMarginPercent: marginMessage
    })
    expect(errorsOf({ ...quote, realMarginPercent: -1 })).toEqual({
      realMarginPercent: marginMessage
    })
  })

  it("asks for the client, the spool and the printer", () => {
    expect(
      errorsOf({ ...quote, clientId: 0, spoolId: 0, printerId: 0 })
    ).toEqual({
      clientId: "Choisissez le client.",
      spoolId: "Choisissez la bobine.",
      printerId: "Choisissez l’imprimante."
    })
  })

  it("asks for the G-code", () => {
    expect(errorsOf({ ...quote, slicedFileId: 0 })).toEqual({
      slicedFileId: "Importez le G-code de la pièce."
    })
  })
})

describe("checkNewProductQuote", () => {
  const productQuote: NewProductQuoteFields = {
    clientId: 1,
    subject: "Silencieux",
    productId: 1,
    spoolId: 1,
    printerId: 1,
    quantity: 10
  }
  const productErrorsOf = (input: unknown) => {
    const result = checkNewProductQuote(input)
    return result.ok ? {} : result.errors
  }

  it("accepts a quote for a client, with a subject, a product of the catalog and a quantity", () => {
    expect(checkNewProductQuote(productQuote)).toEqual({
      ok: true,
      value: productQuote
    })
  })

  it("asks for the product, the client, the spool and the printer", () => {
    expect(
      productErrorsOf({
        ...productQuote,
        productId: 0,
        clientId: 0,
        spoolId: 0,
        printerId: 0
      })
    ).toEqual({
      productId: "Choisissez le produit.",
      clientId: "Choisissez le client.",
      spoolId: "Choisissez la bobine.",
      printerId: "Choisissez l’imprimante."
    })
  })

  it("refuses an empty subject and a quantity out of 1 to 999", () => {
    expect(
      productErrorsOf({ ...productQuote, subject: " ", quantity: 1000 })
    ).toEqual({ subject: subjectMessage, quantity: quantityMessage })
    expect(checkNewProductQuote({ ...productQuote, quantity: 999 }).ok).toBe(
      true
    )
  })
})
