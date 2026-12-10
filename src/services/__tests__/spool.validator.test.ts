import { describe, expect, it } from "vite-plus/test"

import {
  checkSpool,
  checkWeighing,
  paletteColorName,
  spoolIdValidator,
  spoolName,
  updateSpoolValidator
} from "@/services/spool.validator"

const valid = {
  material: "PETG",
  brand: "Prusament",
  colorName: "orange",
  color: "#ff7a1a",
  netWeightGrams: 1000,
  purchasePriceCents: 2999,
  alertThresholdGrams: 150
}

describe("spoolName", () => {
  it("joins material, brand and color name", () => {
    expect(spoolName(valid)).toBe("PETG Prusament orange")
  })
})

describe("checkSpool", () => {
  it("accepts a complete spool", () => {
    expect(checkSpool(valid)).toEqual({ ok: true, value: valid })
  })

  it("accepts a spool without weight nor threshold, left to their defaults", () => {
    const { material, brand, colorName, color, purchasePriceCents } = valid
    const input = { material, brand, colorName, color, purchasePriceCents }
    expect(checkSpool(input)).toEqual({ ok: true, value: input })
  })

  it("accepts a name of exactly 80 characters", () => {
    const colorName = "x".repeat(80 - "PETG Prusament ".length)
    expect(checkSpool({ ...valid, colorName }).ok).toBe(true)
  })

  it("refuses a name of more than 80 characters in all", () => {
    const colorName = "x".repeat(81 - "PETG Prusament ".length)
    expect(checkSpool({ ...valid, colorName })).toEqual({
      ok: false,
      errors: {
        material: "Matériau, marque et couleur : 80 caractères au plus en tout."
      }
    })
  })

  it("refuses a purchase price of 0", () => {
    expect(checkSpool({ ...valid, purchasePriceCents: 0 })).toEqual({
      ok: false,
      errors: {
        purchasePriceCents: "Le prix d’achat doit être supérieur à 0."
      }
    })
  })

  it("refuses an alert threshold of 0", () => {
    expect(checkSpool({ ...valid, alertThresholdGrams: 0 })).toEqual({
      ok: false,
      errors: {
        alertThresholdGrams: "Le seuil d’alerte doit être supérieur à 0."
      }
    })
  })

  it("refuses a filament weight of 0", () => {
    expect(checkSpool({ ...valid, netWeightGrams: 0 })).toEqual({
      ok: false,
      errors: {
        netWeightGrams: "Le poids de filament doit être supérieur à 0."
      }
    })
  })

  it("requires the material, the brand and the color name", () => {
    expect(
      checkSpool({ ...valid, material: "", brand: "", colorName: "" })
    ).toEqual({
      ok: false,
      errors: {
        material: "Le matériau est obligatoire.",
        brand: "La marque est obligatoire.",
        colorName: "Le nom de la couleur est obligatoire."
      }
    })
  })

  it("refuses a tint that is not a hex color", () => {
    expect(checkSpool({ ...valid, color: "orange" })).toEqual({
      ok: false,
      errors: { color: "Couleur invalide." }
    })
  })
})

describe("checkWeighing", () => {
  const weighing = { spoolId: 1, weighedGrams: 620, emptySpoolGrams: 210 }

  it("accepts a weighed weight and an empty spool weight in grams", () => {
    expect(checkWeighing(weighing)).toEqual({ ok: true, value: weighing })
  })

  it("accepts an empty spool of 0 g, and one as heavy as the weighed weight", () => {
    expect(checkWeighing({ ...weighing, emptySpoolGrams: 0 }).ok).toBe(true)
    expect(checkWeighing({ ...weighing, emptySpoolGrams: 620 }).ok).toBe(true)
  })

  it("asks the empty spool weight", () => {
    const { spoolId, weighedGrams } = weighing
    const result = checkWeighing({ spoolId, weighedGrams })
    expect(result.ok).toBe(false)
    expect(result.ok || result.errors.emptySpoolGrams).toBeTruthy()
  })

  it("refuses a weighed weight of 0", () => {
    expect(checkWeighing({ ...weighing, weighedGrams: 0 })).toEqual({
      ok: false,
      errors: { weighedGrams: "Le poids pesé doit être supérieur à 0." }
    })
  })

  it("refuses a negative empty spool weight", () => {
    expect(checkWeighing({ ...weighing, emptySpoolGrams: -1 })).toEqual({
      ok: false,
      errors: { emptySpoolGrams: "Le poids de la bobine vide vaut 0 ou plus." }
    })
  })

  it("refuses an empty spool heavier than the weighed weight", () => {
    expect(checkWeighing({ ...weighing, emptySpoolGrams: 621 })).toEqual({
      ok: false,
      errors: {
        emptySpoolGrams:
          "La bobine vide ne peut pas peser plus que le poids pesé."
      }
    })
  })

  it("refuses weights that are not whole grams", () => {
    const result = checkWeighing({ ...weighing, weighedGrams: 620.5 })
    expect(result.ok).toBe(false)
  })
})

describe("paletteColorName", () => {
  it("lowers the label of a palette swatch", () => {
    expect(paletteColorName("Turquoise")).toBe("turquoise")
  })
})

describe("checkSpool, 32-bit limits", () => {
  it("refuses a purchase price beyond the integer column", () => {
    expect(checkSpool({ ...valid, purchasePriceCents: 99999999999 })).toEqual({
      ok: false,
      errors: { purchasePriceCents: "Le prix d’achat est trop élevé." }
    })
  })

  it("refuses a weight beyond the integer column", () => {
    expect(checkSpool({ ...valid, netWeightGrams: 99999999999 })).toEqual({
      ok: false,
      errors: { netWeightGrams: "Le poids de filament est trop élevé." }
    })
  })

  it("refuses a threshold beyond the integer column", () => {
    expect(checkSpool({ ...valid, alertThresholdGrams: 99999999999 })).toEqual({
      ok: false,
      errors: { alertThresholdGrams: "Le seuil d’alerte est trop élevé." }
    })
  })

  it("accepts the largest integer", () => {
    expect(checkSpool({ ...valid, purchasePriceCents: 2147483647 }).ok).toBe(
      true
    )
  })
})

// Validates with a Standard Schema validator: whether it accepts the input.
function accepts(
  validator: typeof spoolIdValidator | typeof updateSpoolValidator,
  input: unknown
) {
  const result = validator["~standard"].validate(input)
  if (result instanceof Promise) throw new Error("Unexpected async schema")
  return !result.issues
}

describe("spool edit", () => {
  it("accepts a spool id of the integer column only", () => {
    expect(accepts(spoolIdValidator, { id: 1 })).toBe(true)
    expect(accepts(spoolIdValidator, { id: 2147483647 })).toBe(true)
    expect(accepts(spoolIdValidator, { id: 0 })).toBe(false)
    expect(accepts(spoolIdValidator, { id: 1.5 })).toBe(false)
    expect(accepts(spoolIdValidator, { id: 2147483648 })).toBe(false)
  })

  it("checks the edited spool with the spool form schema", () => {
    expect(accepts(updateSpoolValidator, { id: 1, spool: valid })).toBe(true)
    expect(
      accepts(updateSpoolValidator, {
        id: 1,
        spool: { ...valid, purchasePriceCents: 0 }
      })
    ).toBe(false)
  })
})
