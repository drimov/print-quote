// Static data of the new quote mockup, taken from the prototype, already
// formatted for display. The sliced file is read from the G-code (story 13);
// the spool (story 14) and the quote form (story 15) stay on these fixtures.

import type { FormFieldData } from "@/routes/-components/form-dialog"
import {
  spoolFormFields as spoolForm,
  spoolPalette as swatches,
  type Swatch
} from "@/routes/-components/spool-form-dialog"

// The spool the G-code's filament profile (material, brand, color) leads to.
export type GcodeSpool =
  | {
      status: "inStock"
      name: string
      color: string
    }
  | {
      status: "lowStock"
      name: string
      color: string
      warning: string
    }
  | {
      status: "unknown"
      // Material and brand read in the G-code.
      requested: string
      color: string
      colorCode: string
      // New spool form, filled from the G-code.
      spoolForm: FormFieldData[]
      note: string
    }

export type NewQuoteForm = {
  subject: string
  client: string
  clients: string[]
  product: string
  products: string[]
  realMargin: string
  quantity: string
}

export type NewQuoteData = {
  spool: GcodeSpool
  form: NewQuoteForm
  swatches: Swatch[]
  // The draft "Calculer le devis" leads to: nothing is created in the mockup.
  draftQuoteNumber: string
}

export const newQuoteFixture: NewQuoteData = {
  spool: {
    status: "inStock",
    name: "ABS Artillery turquoise",
    color: "#26a69a"
  },
  form: {
    subject: "1-barrel-short",
    client: "Thomas Rey",
    clients: ["Thomas Rey", "Boutique Tactical Lyon", "Nouveau client…"],
    product: "Canon court classique",
    products: [
      "Canon court classique",
      "Silencieux",
      "Gearbox Vector",
      "Gearbox MP7"
    ],
    realMargin: "55 %",
    quantity: "1"
  },
  swatches,
  draftQuoteNumber: "D-20261208-01"
}

export const lowStockNewQuoteFixture: NewQuoteData = {
  ...newQuoteFixture,
  spool: {
    status: "lowStock",
    name: "ABS Artillery turquoise",
    color: "#26a69a",
    warning:
      "Attention : filament insuffisant, 16,65 g nécessaires pour 12 g en stock"
  }
}

// What the G-code fills in the new spool form.
const spoolFromGcode: Record<string, Partial<FormFieldData>> = {
  "f-mat": { value: "ABS" },
  "f-brand": { value: "Artillery" }
}

export const unknownSpoolNewQuoteFixture: NewQuoteData = {
  ...newQuoteFixture,
  spool: {
    status: "unknown",
    requested: "ABS Artillery",
    color: "#2b2b33",
    colorCode: "#2B2B33",
    spoolForm: spoolForm.map((field) => ({
      ...field,
      ...spoolFromGcode[field.id]
    })),
    note: "Matériau, marque et teinte repris du G-code : les prochains fichiers avec ce profil retrouveront cette bobine."
  }
}
