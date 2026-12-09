import { describe, expect, it } from "vite-plus/test"

import {
  checkPrinter,
  checkWearPart,
  newPrinterValidator,
  printerIdValidator,
  updatePrinterValidator,
  usualWearParts
} from "@/services/printers.validator"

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

const nozzle = {
  name: "Buse",
  priceCents: 1200,
  lifetimeMinutes: 480 * 60,
  usedMinutes: 444 * 60
}

describe("checkWearPart", () => {
  it("accepts a valid wear part, free and new, with a name of 80 characters", () => {
    const part = {
      ...nozzle,
      name: "N".repeat(80),
      priceCents: 0,
      usedMinutes: 0
    }
    expect(checkWearPart(part)).toEqual({ ok: true, value: part })
  })

  it("accepts more hours done than the lifetime", () => {
    const part = { ...nozzle, usedMinutes: 500 * 60 }
    expect(checkWearPart(part)).toEqual({ ok: true, value: part })
  })

  it.each([
    ["an empty name", ""],
    ["a name of more than 80 characters", "N".repeat(81)]
  ])("refuses %s", (_case, name) => {
    expect(checkWearPart({ ...nozzle, name })).toEqual({
      ok: false,
      errors: { name: "Le nom est obligatoire, 80 caractères au plus." }
    })
  })

  it.each([
    ["priceCents", -1, "Le prix vaut 0 ou plus."],
    ["lifetimeMinutes", 0, "La durée de vie doit être supérieure à 0."],
    ["lifetimeMinutes", -60, "La durée de vie doit être supérieure à 0."],
    ["usedMinutes", -60, "Les heures déjà faites valent 0 ou plus."]
  ])("refuses %s at %i", (field, value, message) => {
    expect(checkWearPart({ ...nozzle, [field]: value })).toEqual({
      ok: false,
      errors: { [field]: message }
    })
  })
})

describe("usualWearParts", () => {
  it("proposes the usual parts, new, with an indicative price and lifetime", () => {
    expect(
      usualWearParts.map((part) => [
        part.name,
        part.priceCents,
        part.lifetimeMinutes / 60,
        part.usedMinutes
      ])
    ).toEqual([
      ["Buse", 1500, 500, 0],
      ["Plateau PEI", 4500, 1500, 0],
      ["Courroies", 3000, 3000, 0],
      ["Ventilateurs", 2500, 2000, 0],
      ["Hotend", 6000, 4000, 0]
    ])
    for (const part of usualWearParts) expect(checkWearPart(part).ok).toBe(true)
  })
})

describe("newPrinterValidator", () => {
  const validate = (input: unknown) =>
    newPrinterValidator["~standard"].validate(input) as {
      value?: unknown
      issues?: unknown[]
    }

  it("accepts a new printer with its wear parts", () => {
    const printer = { ...valid, wearParts: [nozzle] }
    expect(validate(printer)).toEqual({ value: printer })
  })

  it("refuses a new printer without its wear parts", () => {
    expect(validate(valid).issues).toHaveLength(1)
  })

  it("refuses a new printer whose wear part has a negative price", () => {
    expect(
      validate({ ...valid, wearParts: [{ ...nozzle, priceCents: -1 }] }).issues
    ).toHaveLength(1)
  })
})

type Validated = { value?: unknown; issues?: unknown[] }

describe("updatePrinterValidator", () => {
  const validate = (input: unknown) =>
    updatePrinterValidator["~standard"].validate(input) as Validated

  it("accepts an edited printer: its id and the fields of the printer form", () => {
    const printer = { id: 1, ...valid, purchasePriceCents: 205000 }
    expect(validate(printer)).toEqual({ value: printer })
  })

  it("refuses an edited printer with an empty model", () => {
    expect(validate({ id: 1, ...valid, model: "" }).issues).toHaveLength(1)
  })

  it("refuses an edited printer without its id", () => {
    expect(validate(valid).issues).toHaveLength(1)
  })
})

describe("printerIdValidator", () => {
  const validate = (input: unknown) =>
    printerIdValidator["~standard"].validate(input) as Validated

  it.each([1, 2_147_483_647])("accepts the id %i", (id) => {
    expect(validate({ id })).toEqual({ value: { id } })
  })

  it.each([0, 1.5, 2_147_483_648])("refuses the id %d", (id) => {
    expect(validate({ id }).issues).toHaveLength(1)
  })
})
