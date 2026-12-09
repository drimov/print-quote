// Static data of the quotes list mockup, taken from the prototype (DATA.quotes), already formatted for display.

export type QuoteStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "declined"
  | "cancelled"

export type QuoteTab = "all" | QuoteStatus

export type QuoteRow = {
  quoteNumber: string
  date: string
  clientName: string
  subject: string
  total: string
  netProfit: string
  status: QuoteStatus
}

export type QuotesListData = { quotesByTab: Record<QuoteTab, QuoteRow[]> }

const quotes = {
  "D-20261202-01": {
    quoteNumber: "D-20261202-01",
    date: "2 déc.",
    clientName: "Boutique Tactical Lyon",
    subject: "Gearbox MP7 et silencieux",
    total: "1 410,23 €",
    netProfit: "1 156,06 €",
    status: "accepted"
  },
  "D-20261201-01": {
    quoteNumber: "D-20261201-01",
    date: "1 déc.",
    clientName: "Airsoft Club des Monts d’Or",
    subject: "Canons courts pour le club",
    total: "520,07 €",
    netProfit: "171,62 €",
    status: "sent"
  },
  "D-20261128-01": {
    quoteNumber: "D-20261128-01",
    date: "28 nov.",
    clientName: "Thomas Rey",
    subject: "Support de lampe tactique",
    total: "71,28 €",
    netProfit: "39,20 €",
    status: "draft"
  },
  "D-20261126-01": {
    quoteNumber: "D-20261126-01",
    date: "26 nov.",
    clientName: "Airsoft Club des Monts d’Or",
    subject: "Canons courts pour le club, première version",
    total: "391,92 €",
    netProfit: "129,33 €",
    status: "cancelled"
  },
  "D-20261120-01": {
    quoteNumber: "D-20261120-01",
    date: "20 nov.",
    clientName:
      "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
    subject: "Gearbox Vector et boîtiers de batterie",
    total: "367,75 €",
    netProfit: "227,47 €",
    status: "accepted"
  },
  "D-20261114-01": {
    quoteNumber: "D-20261114-01",
    date: "14 nov.",
    clientName: "Boutique Tactical Lyon",
    subject: "Silencieux, série de 25",
    total: "628,23 €",
    netProfit: "314,11 €",
    status: "declined"
  },
  "D-20261110-01": {
    quoteNumber: "D-20261110-01",
    date: "10 nov.",
    clientName: "Laura Petit",
    subject: "Pièce de rechange de mixeur",
    total: "51,19 €",
    netProfit: "29,86 €",
    status: "sent"
  }
} satisfies Record<string, QuoteRow>

export const quotesListFixture: QuotesListData = {
  quotesByTab: {
    all: [
      quotes["D-20261202-01"],
      quotes["D-20261201-01"],
      quotes["D-20261128-01"],
      quotes["D-20261126-01"],
      quotes["D-20261120-01"],
      quotes["D-20261114-01"],
      quotes["D-20261110-01"]
    ],
    draft: [quotes["D-20261128-01"]],
    sent: [quotes["D-20261201-01"], quotes["D-20261110-01"]],
    accepted: [quotes["D-20261202-01"], quotes["D-20261120-01"]],
    declined: [quotes["D-20261114-01"]],
    cancelled: [quotes["D-20261126-01"]]
  }
}

export const emptyQuotesListFixture: QuotesListData = {
  quotesByTab: {
    all: [],
    draft: [],
    sent: [],
    accepted: [],
    declined: [],
    cancelled: []
  }
}
