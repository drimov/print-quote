// Static data of the new quote mockup, taken from the prototype, already formatted for display.

export type SlicedFile = {
  fileName: string
  slicer: string
  filament: string
  printTime: string
  filamentProfile: string
  printer: string
  copiesPerPlate: string
  match: string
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
  // The draft "Calculer le devis" leads to: nothing is created in the mockup.
  draftQuoteNumber: string
}

export const newQuoteFixture: NewQuoteData = {
  slicedFile: {
    fileName: "1-barrel-short.gcode",
    slicer: "OrcaSlicer 2.4.2, miniature lue",
    filament: "16,65 g, supports compris",
    printTime: "1 h 12 min 55 s",
    filamentProfile: "ABS Artillery, #26A69A",
    printer: "Voron 2.4 350, buse 0,4",
    copiesPerPlate: "1",
    match:
      "Bobine trouvée : ABS Artillery turquoise, 642 g en stock. Imprimante trouvée : Voron 2.4 350."
  },
  form: {
    subject: "Canon court, pièce unique",
    client: "Thomas Rey",
    clients: ["Thomas Rey", "Boutique Tactical Lyon", "Nouveau client…"],
    product: "Canon court classique, marge réelle 33 %",
    products: [
      "Canon court classique, marge réelle 33 %",
      "Silencieux, marge réelle 50 %"
    ],
    oneOffPartName: "Canon court, pièce unique",
    realMargin: "55 %",
    quantity: "1"
  },
  draftQuoteNumber: "D-20261208-01"
}
