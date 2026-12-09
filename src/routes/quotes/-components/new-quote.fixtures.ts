// Static data of the new quote mockup, taken from the prototype, already formatted for display.

import type { FormFieldData } from "@/routes/-components/form-dialog"
import type { Swatch } from "@/routes/-components/spool-form-dialog"
import {
  spoolForm,
  swatches
} from "@/routes/spools/-components/spools.fixtures"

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

export type SlicedFile = {
  fileName: string
  slicer: string
  filament: string
  supports: string
  printTime: string
  spool: GcodeSpool
  printer: string
  copiesPerPlate: string
  printSettings: string
}

export type NewQuoteForm = {
  subject: string
  client: string
  clients: string[]
  product: string
  products: string[]
  oneOffPartName: string
  realMargin: string
  quantity: string
}

export type NewQuoteData = {
  slicedFile: SlicedFile
  form: NewQuoteForm
  swatches: Swatch[]
  // The draft "Calculer le devis" leads to: nothing is created in the mockup.
  draftQuoteNumber: string
}

const slicedFile: Omit<SlicedFile, "spool"> = {
  fileName: "1-barrel-short.gcode",
  slicer: "OrcaSlicer 2.4.2, miniature lue",
  filament: "16,65 g",
  supports: "Oui, arborescents (auto)",
  printTime: "1 h 12 min 55 s",
  printer: "Voron 2.4 350",
  copiesPerPlate: "1",
  printSettings: "0,20 mm · 25 % · 4 parois"
}

export const newQuoteFixture: NewQuoteData = {
  slicedFile: {
    ...slicedFile,
    spool: {
      status: "inStock",
      name: "ABS Artillery turquoise",
      color: "#26a69a"
    }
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
    oneOffPartName: "1-barrel-short",
    realMargin: "55 %",
    quantity: "1"
  },
  swatches,
  draftQuoteNumber: "D-20261208-01"
}

export const lowStockNewQuoteFixture: NewQuoteData = {
  ...newQuoteFixture,
  slicedFile: {
    ...slicedFile,
    spool: {
      status: "lowStock",
      name: "ABS Artillery turquoise",
      color: "#26a69a",
      warning:
        "Attention : filament insuffisant, 16,65 g nécessaires pour 12 g en stock"
    }
  }
}

// What the G-code fills in the new spool form; the color name stays to type.
const spoolFromGcode: Record<string, Partial<FormFieldData>> = {
  "f-mat": { value: "ABS" },
  "f-brand": { value: "Artillery" },
  "f-colname": { placeholder: "noir" }
}

export const unknownSpoolNewQuoteFixture: NewQuoteData = {
  ...newQuoteFixture,
  slicedFile: {
    ...slicedFile,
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
}
