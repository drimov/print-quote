import type { FormFieldData } from "@/routes/-components/form-dialog"
import type { ArchivedItem } from "@/routes/-components/list-page-header"

export type ClientRow = {
  id: string
  name: string
  email: string
  revenue: string
}

export type ClientsData = {
  clients: ClientRow[]
  archived: ArchivedItem[]
  clientForm: FormFieldData[]
}

const archived: ArchivedItem[] = [
  { name: "Garage Moreau", note: "archivé le 15 oct." }
]

const clientForm: FormFieldData[] = [
  {
    id: "f-ccompany",
    label: "Société",
    maxLength: 100,
    placeholder: "Airsoft Club des Monts d’Or"
  },
  {
    id: "f-clast",
    label: "Nom du contact",
    maxLength: 20,
    placeholder: "Faure"
  },
  {
    id: "f-cfirst",
    label: "Prénom du contact",
    maxLength: 20,
    placeholder: "Julien"
  },
  { id: "f-cmail", label: "Email", placeholder: "contact@exemple.fr" },
  {
    id: "f-caddr",
    label: "Adresse",
    placeholder: "1 rue de la Paix, 69001 Lyon"
  }
]

export const clientsFixture: ClientsData = {
  clients: [
    {
      id: "c1",
      name: "Boutique Tactical Lyon",
      email: "commandes@tactical-lyon.fr",
      revenue: "1 398,66 €"
    },
    {
      id: "c2",
      name: "Airsoft Club des Monts d’Or",
      email: "bureau@acmo-airsoft.fr",
      revenue: "0,00 €"
    },
    {
      id: "c3",
      name: "Thomas Rey",
      email: "thomas.rey@exemple.fr",
      revenue: "0,00 €"
    },
    {
      id: "c4",
      name: "Association sportive de tir de loisir et d’airsoft du Pays de l’Arbresle",
      email: "tresorerie@astla-paysdelarbresle.org",
      revenue: "378,95 €"
    },
    {
      id: "c5",
      name: "Laura Petit",
      email: "laura.petit@exemple.fr",
      revenue: "0,00 €"
    }
  ],
  archived,
  clientForm
}

export const emptyClientsFixture: ClientsData = {
  clients: [],
  archived,
  clientForm
}
