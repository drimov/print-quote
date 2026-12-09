import type { labels } from "@/lib/labels"

export type QuoteStatus = keyof typeof labels.status

export type ClientQuote = {
  quoteNumber: string
  subject: string
  total: string
  status: QuoteStatus
}

export type ClientDetail = {
  id: string
  name: string
  contact: string
  email: string
  address: string
  quotes: ClientQuote[]
}

// Each client's record, by id, as the detail route loads it.
export const clientDetailsFixture: Record<string, ClientDetail> = {
  c1: {
    id: "c1",
    name: "Boutique Tactical Lyon",
    contact: "Karim Benali",
    email: "commandes@tactical-lyon.fr",
    address: "14 rue Paul-Bert, 69003 Lyon",
    quotes: [
      {
        quoteNumber: "D-20261202-01",
        subject: "Gearbox MP7 et silencieux",
        total: "1 410,23 €",
        status: "accepted"
      },
      {
        quoteNumber: "D-20261114-01",
        subject: "Silencieux, série de 25",
        total: "628,23 €",
        status: "declined"
      }
    ]
  },
  c2: {
    id: "c2",
    name: "Airsoft Club des Monts d’Or",
    contact: "Julien Faure",
    email: "bureau@acmo-airsoft.fr",
    address: "Chemin des Carrières, 69450 Saint-Cyr-au-Mont-d’Or",
    quotes: [
      {
        quoteNumber: "D-20261201-01",
        subject: "Canons courts pour le club",
        total: "520,07 €",
        status: "sent"
      },
      {
        quoteNumber: "D-20261126-01",
        subject: "Canons courts pour le club, première version",
        total: "391,92 €",
        status: "cancelled"
      }
    ]
  },
  c3: {
    id: "c3",
    name: "Thomas Rey",
    contact: "Thomas Rey",
    email: "thomas.rey@exemple.fr",
    address: "3 place Carnot, 69002 Lyon",
    quotes: [
      {
        quoteNumber: "D-20261128-01",
        subject: "Support de lampe tactique",
        total: "71,28 €",
        status: "draft"
      }
    ]
  },
  c4: {
    id: "c4",
    name: "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
    contact: "Martine Girard",
    email: "tresorerie@astla-paysdelarbresle.org",
    address: "2 allée du Stade, 69210 L’Arbresle",
    quotes: [
      {
        quoteNumber: "D-20261120-01",
        subject: "Gearbox Vector et boîtiers de batterie",
        total: "367,75 €",
        status: "accepted"
      }
    ]
  },
  c5: {
    id: "c5",
    name: "Laura Petit",
    contact: "Laura Petit",
    email: "laura.petit@exemple.fr",
    address: "27 avenue Jean-Jaurès, 69007 Lyon",
    quotes: [
      {
        quoteNumber: "D-20261110-01",
        subject: "Pièce de rechange de mixeur",
        total: "51,19 €",
        status: "sent"
      }
    ]
  }
}
