import type { NewClient } from "./clients.repository"

// Development clients, taken from the prototype.
export const clientsSeed: NewClient[] = [
  {
    company: "Boutique Tactical Lyon",
    contactLastName: "Benali",
    contactFirstName: "Karim",
    email: "commandes@tactical-lyon.fr",
    address: "14 rue Paul-Bert, 69003 Lyon"
  },
  {
    company: "Airsoft Club des Monts d’Or",
    contactLastName: "Faure",
    contactFirstName: "Julien",
    email: "bureau@acmo-airsoft.fr",
    address: "Chemin des Carrières, 69450 Saint-Cyr-au-Mont-d’Or"
  },
  {
    company: null,
    contactLastName: "Rey",
    contactFirstName: "Thomas",
    email: "thomas.rey@exemple.fr",
    address: "3 place Carnot, 69002 Lyon"
  },
  {
    company:
      "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
    contactLastName: "Girard",
    contactFirstName: "Martine",
    email: "tresorerie@astla-paysdelarbresle.org",
    address: "2 allée du Stade, 69210 L’Arbresle"
  },
  {
    company: null,
    contactLastName: "Petit",
    contactFirstName: "Laura",
    email: "laura.petit@exemple.fr",
    address: "27 avenue Jean-Jaurès, 69007 Lyon"
  },
  // The prototype's archived client.
  {
    company: "Garage Moreau",
    contactLastName: null,
    contactFirstName: null,
    email: "contact@garage-moreau.fr",
    address: null,
    archivedAt: new Date("2026-10-15T10:00:00+02:00")
  }
]
