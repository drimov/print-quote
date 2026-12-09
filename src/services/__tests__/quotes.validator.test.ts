import { describe, expect, it } from "vite-plus/test"

import {
  checkLaborMinutes,
  checkNewProductQuote,
  checkNewProductQuoteLine,
  checkNewQuote,
  checkNewQuoteLine,
  checkQuoteAdjustments,
  checkQuoteDetails,
  checkQuoteLineChanges,
  decideQuoteValidator,
  isQuoteQuantity,
  newQuoteSearch,
  quoteSearch,
  type LaborMinutesFields,
  type NewProductQuoteFields,
  type NewQuoteFields,
  type QuoteAdjustmentsFields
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

describe("isQuoteQuantity", () => {
  it("accepts a whole quantity from 1 to 999 and nothing else", () => {
    for (const quantity of [1, 10, 999])
      expect(isQuoteQuantity(quantity)).toBe(true)
    for (const quantity of [0, -1, 1000, 2.5, Number.NaN])
      expect(isQuoteQuantity(quantity), String(quantity)).toBe(false)
  })
})

describe("checkQuoteAdjustments", () => {
  const adjustments: QuoteAdjustmentsFields = {
    rushSurchargePercent: 20,
    discountPercent: 10,
    depositPercent: 30,
    leadTimeBusinessDays: 10,
    validityDays: 30
  }
  const adjustmentErrors = (input: unknown) => {
    const result = checkQuoteAdjustments(input)
    return result.ok ? {} : result.errors
  }
  const messages = {
    rushSurchargePercent: "L’urgence va de 0 à 100 %.",
    discountPercent: "La remise va de 0 à 100 %.",
    depositPercent: "L’acompte va de 0 à 100 %."
  } as const

  it("accepts a rush surcharge, a discount, a deposit and a lead time", () => {
    expect(checkQuoteAdjustments(adjustments)).toEqual({
      ok: true,
      value: adjustments
    })
  })

  it("accepts a rush surcharge, a discount or a deposit from 0 to 100 % and refuses one outside", () => {
    for (const [field, message] of Object.entries(messages)) {
      for (const percent of [0, 100])
        expect(
          checkQuoteAdjustments({ ...adjustments, [field]: percent }).ok,
          `${field} ${percent}`
        ).toBe(true)
      for (const percent of [-1, 101])
        expect(
          adjustmentErrors({ ...adjustments, [field]: percent }),
          `${field} ${percent}`
        ).toEqual({ [field]: message })
      // The form only sends whole percentages.
      expect(
        checkQuoteAdjustments({ ...adjustments, [field]: 12.5 }).ok,
        `${field} 12.5`
      ).toBe(false)
    }
  })

  it("accepts a lead time from 0 to 365 business days and refuses one outside", () => {
    for (const days of [0, 365])
      expect(
        checkQuoteAdjustments({ ...adjustments, leadTimeBusinessDays: days }).ok
      ).toBe(true)
    for (const days of [-1, 366])
      expect(
        adjustmentErrors({ ...adjustments, leadTimeBusinessDays: days })
      ).toEqual({
        leadTimeBusinessDays:
          "Le délai de réalisation va de 0 à 365 jours ouvrés."
      })
    expect(
      checkQuoteAdjustments({ ...adjustments, leadTimeBusinessDays: 2.5 }).ok
    ).toBe(false)
  })

  it("accepts a validity from 1 to 365 days and refuses one outside", () => {
    for (const days of [1, 365])
      expect(
        checkQuoteAdjustments({ ...adjustments, validityDays: days })
      ).toEqual({ ok: true, value: { ...adjustments, validityDays: days } })
    for (const days of [0, 366])
      expect(adjustmentErrors({ ...adjustments, validityDays: days })).toEqual({
        validityDays: "La validité va de 1 à 365 jours."
      })
    expect(
      checkQuoteAdjustments({ ...adjustments, validityDays: 2.5 }).ok
    ).toBe(false)
  })

  it("requires every adjustment", () => {
    const { discountPercent: _, ...withoutDiscount } = adjustments
    expect(checkQuoteAdjustments(withoutDiscount).ok).toBe(false)
  })
})

describe("checkQuoteDetails", () => {
  const details = { clientId: 2, subject: "Supports de téléphone" }
  const detailErrors = (input: unknown) => {
    const result = checkQuoteDetails(input)
    return result.ok ? {} : result.errors
  }

  it("accepts a client and a subject", () => {
    expect(checkQuoteDetails(details)).toEqual({ ok: true, value: details })
    expect(checkQuoteDetails({ ...details, subject: "x".repeat(80) }).ok).toBe(
      true
    )
  })

  it("refuses an empty subject, one of spaces or one of more than 80 characters", () => {
    for (const subject of ["", "   ", "x".repeat(81)])
      expect(detailErrors({ ...details, subject }), subject).toEqual({
        subject: subjectMessage
      })
  })

  it("requires a client", () => {
    expect(detailErrors({ ...details, clientId: 0 })).toEqual({
      clientId: "Choisissez le client."
    })
  })
})

describe("checkQuoteLineChanges", () => {
  const changes = {
    spoolId: 2,
    printerId: 3,
    otherCostsCents: 1250,
    quantity: 10,
    realMarginPercent: 50
  }
  const changeErrors = (input: unknown) => {
    const result = checkQuoteLineChanges(input)
    return result.ok ? {} : result.errors
  }

  it("accepts a spool, a printer and other costs of 0 or more", () => {
    expect(checkQuoteLineChanges(changes)).toEqual({ ok: true, value: changes })
    expect(checkQuoteLineChanges({ ...changes, otherCostsCents: 0 }).ok).toBe(
      true
    )
  })

  it("refuses negative other costs", () => {
    expect(changeErrors({ ...changes, otherCostsCents: -1 })).toEqual({
      otherCostsCents: "Les autres coûts valent 0 ou plus."
    })
  })

  it("requires a spool and a printer", () => {
    expect(changeErrors({ ...changes, spoolId: 0, printerId: 0 })).toEqual({
      spoolId: "Choisissez la bobine.",
      printerId: "Choisissez l’imprimante."
    })
  })

  it("accepts a quantity from 1 to 999 and a real margin from 0 to 95 %", () => {
    for (const [quantity, realMarginPercent] of [
      [1, 0],
      [999, 95]
    ])
      expect(
        checkQuoteLineChanges({ ...changes, quantity, realMarginPercent }).ok
      ).toBe(true)
  })

  it("refuses a quantity out of 1 to 999 or with decimals, as on a new quote", () => {
    for (const quantity of [0, 1000])
      expect(changeErrors({ ...changes, quantity })).toEqual({
        quantity: quantityMessage
      })
    expect(changeErrors({ ...changes, quantity: 2.5 })).toHaveProperty(
      "quantity"
    )
  })

  it("refuses a real margin out of 0 to 95 %, as on a new quote", () => {
    for (const realMarginPercent of [-1, 96])
      expect(changeErrors({ ...changes, realMarginPercent })).toEqual({
        realMarginPercent: marginMessage
      })
  })
})

describe("checkLaborMinutes", () => {
  const minutes: LaborMinutesFields = {
    designMinutes: 0,
    slicerMinutes: 10,
    launchMinutes: 5,
    removalMinutes: 3,
    finishingMinutes: 5,
    qualityMinutes: 2
  }

  it("accepts whole minutes of 0 or more, without a maximum", () => {
    expect(checkLaborMinutes(minutes)).toEqual({ ok: true, value: minutes })
    expect(checkLaborMinutes({ ...minutes, designMinutes: 100_000 }).ok).toBe(
      true
    )
  })

  it("refuses a negative or a non-whole number of minutes, step by step", () => {
    for (const step of Object.keys(minutes))
      for (const value of [-1, 2.5]) {
        const result = checkLaborMinutes({ ...minutes, [step]: value })
        expect(result.ok, `${step} ${value}`).toBe(false)
        if (!result.ok)
          expect(Object.keys(result.errors), `${step} ${value}`).toEqual([step])
      }
    const negative = checkLaborMinutes({ ...minutes, finishingMinutes: -5 })
    expect(negative.ok ? {} : negative.errors).toEqual({
      finishingMinutes: "Les minutes valent 0 ou plus, en nombre entier."
    })
  })
})

describe("checkNewQuoteLine", () => {
  const { clientId: _client, subject: _subject, ...piece } = quote

  it("accepts a one-off part without client nor subject, which are the quote's", () => {
    expect(checkNewQuoteLine(piece)).toEqual({ ok: true, value: piece })
    // A client or a subject sent along is not kept.
    expect(checkNewQuoteLine(quote)).toEqual({ ok: true, value: piece })
  })

  it("refuses the part as on a new quote: designation, quantity, margin, G-code, spool, printer", () => {
    const result = checkNewQuoteLine({
      ...piece,
      name: "",
      quantity: 1000,
      realMarginPercent: 96,
      slicedFileId: 0,
      spoolId: 0,
      printerId: 0
    })
    expect(result.ok ? {} : result.errors).toEqual({
      name: nameMessage,
      quantity: quantityMessage,
      realMarginPercent: marginMessage,
      slicedFileId: "Importez le G-code de la pièce.",
      spoolId: "Choisissez la bobine.",
      printerId: "Choisissez l’imprimante."
    })
  })
})

describe("checkNewProductQuoteLine", () => {
  const piece = { productId: 3, spoolId: 1, printerId: 1, quantity: 10 }

  it("accepts a product of the catalog, its spool, printer and quantity", () => {
    expect(checkNewProductQuoteLine(piece)).toEqual({ ok: true, value: piece })
  })

  it("asks for the product and refuses a quantity out of 1 to 999", () => {
    const result = checkNewProductQuoteLine({
      ...piece,
      productId: 0,
      quantity: 0
    })
    expect(result.ok ? {} : result.errors).toEqual({
      productId: "Choisissez le produit.",
      quantity: quantityMessage
    })
  })
})

describe("newQuoteSearch and quoteSearch", () => {
  it("keeps the number of the draft a piece is added to, 20 characters at most", () => {
    expect(newQuoteSearch({ quote: "D-20261209-01" })).toEqual({
      quote: "D-20261209-01"
    })
    expect(newQuoteSearch({})).toEqual({})
    expect(newQuoteSearch({ quote: "D".repeat(21) })).toEqual({})
    expect(newQuoteSearch({ quote: 12 })).toEqual({})
  })

  it("keeps the id of the line to open, a whole number of 1 or more", () => {
    expect(quoteSearch({ line: 4 })).toEqual({ line: 4 })
    expect(quoteSearch({})).toEqual({})
    expect(quoteSearch({ line: 0 })).toEqual({})
    expect(quoteSearch({ line: 1.5 })).toEqual({})
    expect(quoteSearch({ line: "4" })).toEqual({})
  })
})

describe("decideQuoteValidator", () => {
  const validate = (input: unknown) =>
    decideQuoteValidator["~standard"].validate(input)
  const refused = (input: unknown) => {
    const result = validate(input)
    return "issues" in result ? result.issues?.map((issue) => issue.path) : []
  }

  it("takes the number of the quote and the answer of the client", () => {
    for (const decision of ["accepted", "declined"]) {
      const input = { number: "D-20261209-01", decision }
      expect(validate(input)).toEqual({ value: input })
    }
  })

  it("refuses another status, or a number longer than a quote number", () => {
    expect(refused({ number: "D-20261209-01", decision: "cancelled" })).toEqual(
      [["decision"]]
    )
    expect(
      refused({ number: "D-".padEnd(21, "0"), decision: "accepted" })
    ).toEqual([["number"]])
  })
})
