import { describe, expect, it } from "vite-plus/test"

import {
  checkSpool,
  paletteColorName,
  spoolName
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
