import { describe, expect, it } from "vite-plus/test"

import {
  checkProduct,
  defaultMinutes,
  productIdValidator,
  updateProductValidator,
  type NewProductFields
} from "@/services/products.validator"

const product: NewProductFields = {
  name: "Support de téléphone",
  slicedFileId: 1,
  ...defaultMinutes,
  realMarginPercent: 50
}

const errorsOf = (input: unknown) => {
  const result = checkProduct(input)
  return result.ok ? {} : result.errors
}

describe("defaultMinutes", () => {
  it("prefills a new product with 0, 10, 5, 3, 5 and 2 minutes", () => {
    expect(defaultMinutes).toEqual({
      designMinutes: 0,
      slicerMinutes: 10,
      launchMinutes: 5,
      removalMinutes: 3,
      finishingMinutes: 5,
      qualityMinutes: 2
    })
  })
})

describe("checkProduct", () => {
  it("accepts a product with a name, a G-code, its minutes and a margin", () => {
    expect(checkProduct(product)).toEqual({ ok: true, value: product })
  })

  it("refuses a product without a name", () => {
    expect(errorsOf({ ...product, name: "" })).toEqual({
      name: "Le nom est obligatoire, 80 caractères au plus."
    })
  })

  it("refuses a name made only of spaces", () => {
    expect(errorsOf({ ...product, name: "   " })).toEqual({
      name: "Le nom est obligatoire, 80 caractères au plus."
    })
  })

  it("accepts a name of 80 characters and refuses one of 81", () => {
    expect(checkProduct({ ...product, name: "a".repeat(80) }).ok).toBe(true)
    expect(errorsOf({ ...product, name: "a".repeat(81) })).toEqual({
      name: "Le nom est obligatoire, 80 caractères au plus."
    })
  })

  it("refuses a product without a G-code", () => {
    expect(errorsOf({ ...product, slicedFileId: 0 })).toEqual({
      slicedFileId: "Importez le G-code du plateau."
    })
  })

  it("accepts a real margin from 0 to 95 % and refuses one above", () => {
    expect(checkProduct({ ...product, realMarginPercent: 0 }).ok).toBe(true)
    expect(checkProduct({ ...product, realMarginPercent: 95 }).ok).toBe(true)
    expect(errorsOf({ ...product, realMarginPercent: 96 })).toEqual({
      realMarginPercent: "La marge réelle va de 0 à 95 %."
    })
    expect(errorsOf({ ...product, realMarginPercent: -1 })).toEqual({
      realMarginPercent: "La marge réelle va de 0 à 95 %."
    })
    // The integer column refuses decimals; the form refuses them before.
    expect(checkProduct({ ...product, realMarginPercent: 50.5 }).ok).toBe(false)
  })

  it("accepts whole minutes of 0 or more, with no maximum", () => {
    expect(checkProduct({ ...product, finishingMinutes: 600 }).ok).toBe(true)
    expect(errorsOf({ ...product, designMinutes: -1 })).toEqual({
      designMinutes: "Les minutes valent 0 ou plus, en nombre entier."
    })
    expect(checkProduct({ ...product, qualityMinutes: 1.5 }).ok).toBe(false)
  })
})

type Validated = { value?: unknown; issues?: readonly unknown[] }

describe("updateProductValidator", () => {
  const validate = (input: unknown) =>
    updateProductValidator["~standard"].validate(input) as Validated

  it("accepts an edited product: its id and the fields of the product form", () => {
    const edited = { id: 1, ...product, realMarginPercent: 40 }
    expect(validate(edited)).toEqual({ value: edited })
  })

  it("refuses an edited product with a margin above 95 %", () => {
    expect(
      validate({ id: 1, ...product, realMarginPercent: 96 }).issues
    ).toHaveLength(1)
  })

  it("refuses an edited product without its id", () => {
    expect(validate(product).issues).toHaveLength(1)
  })

  it("does not take an archiving time from the form", () => {
    expect(
      validate({ id: 1, ...product, archivedAt: new Date() }).value
    ).toEqual({ id: 1, ...product })
  })
})

describe("productIdValidator", () => {
  const validate = (input: unknown) =>
    productIdValidator["~standard"].validate(input) as Validated

  it.each([1, 2_147_483_647])("accepts the id %i", (id) => {
    expect(validate({ id })).toEqual({ value: { id } })
  })

  it.each([0, 1.5, 2_147_483_648])("refuses the id %d", (id) => {
    expect(validate({ id }).issues).toHaveLength(1)
  })
})
