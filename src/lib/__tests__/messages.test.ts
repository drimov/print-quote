import { describe, expect, it } from "vite-plus/test"

import { marginMessage, quantityMessage } from "@/lib/messages"
import { checkProduct } from "@/services/products.validator"
import { checkNewQuoteLine } from "@/services/quotes.validator"

describe("shared validation messages", () => {
  it("gives the margin message of the product validator", () => {
    const result = checkProduct({ realMarginPercent: 99 })
    expect(!result.ok && result.errors.realMarginPercent).toBe(marginMessage)
  })

  it("gives the margin message of the quote line validator", () => {
    const result = checkNewQuoteLine({ realMarginPercent: 99, quantity: 0 })
    expect(!result.ok && result.errors.realMarginPercent).toBe(marginMessage)
    expect(!result.ok && result.errors.quantity).toBe(quantityMessage)
  })
})
