// Static data of the new quote mockup, taken from the prototype, already
// formatted for display. The sliced file and its spool are read from the
// G-code (stories 13 and 14); the quote form (story 15) stays on these fixtures.

import {
  spoolPalette as swatches,
  type Swatch
} from "@/routes/-components/spool-form-dialog"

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
  form: NewQuoteForm
  swatches: Swatch[]
  // The draft "Calculer le devis" leads to: nothing is created in the mockup.
  draftQuoteNumber: string
}

export const newQuoteFixture: NewQuoteData = {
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
