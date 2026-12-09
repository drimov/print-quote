import { describe, expect, it } from "vite-plus/test"

import { checkPrinter } from "@/services/printers.validator"

const valid = {
  model: "Voron 2.4 350",
  purchasePriceCents: 165000,
  upgradesCents: 25000,
  resaleValueCents: 40000,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 10
}

describe("checkPrinter", () => {
  it("accepts a valid printer, with 0 for the optional amounts and preheat", () => {
    const printer = {
      ...valid,
      model: "M".repeat(80),
      upgradesCents: 0,
      resaleValueCents: 0,
      preheatMinutes: 0
    }
    expect(checkPrinter(printer)).toEqual({ ok: true, value: printer })
  })

  it.each([
    ["an empty model", ""],
    ["a model of more than 80 characters", "M".repeat(81)]
  ])("refuses %s", (_case, model) => {
    expect(checkPrinter({ ...valid, model })).toEqual({
      ok: false,
      errors: { model: "Le modèle est obligatoire, 80 caractères au plus." }
    })
  })

  it.each([
    ["purchasePriceCents", 0, "Le prix d’achat doit être supérieur à 0."],
    ["purchasePriceCents", -100, "Le prix d’achat doit être supérieur à 0."],
    ["lifetimeMinutes", 0, "La durée de vie doit être supérieure à 0."],
    ["lifetimeMinutes", -60, "La durée de vie doit être supérieure à 0."],
    ["powerWatts", 0, "La puissance doit être supérieure à 0."],
    ["powerWatts", -1, "La puissance doit être supérieure à 0."],
    ["preheatMinutes", -1, "Le préchauffage vaut 0 ou plus."],
    ["upgradesCents", -1, "Les améliorations valent 0 ou plus."],
    ["resaleValueCents", -1, "La valeur de revente vaut 0 ou plus."]
  ])("refuses %s at %i", (field, value, message) => {
    expect(checkPrinter({ ...valid, [field]: value })).toEqual({
      ok: false,
      errors: { [field]: message }
    })
  })
})
