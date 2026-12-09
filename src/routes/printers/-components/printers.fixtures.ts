import type { FormFieldData } from "@/routes/-components/form-dialog"
import type { ArchivedItem } from "@/routes/-components/list-page-header"

export type WearPart = {
  name: string
  price: string
  lifetime: string
  usedHours: string
  usage: string
}

export type Printer = {
  id: string
  name: string
  fields: FormFieldData[]
  // Wear part close to its end of life, or null.
  alert: string | null
  wearParts: WearPart[]
  hourlyCost: string
  hourlyDepreciation: string
  hourlyWear: string
}

export type PrintersData = {
  printers: Printer[]
  archived: ArchivedItem[]
  printerForm: FormFieldData[]
  // Date shown by default when noting a replacement.
  replacementDate: string
}

const archived: ArchivedItem[] = [
  { name: "Ender 3 V2", note: "vendue, archivée le 3 sept." }
]

const printerForm: FormFieldData[] = [
  {
    id: "f-prname",
    label: "Modèle",
    maxLength: 80,
    placeholder: "Voron Trident 300"
  },
  { id: "f-buy", label: "Prix d’achat", placeholder: "1 200 €" },
  { id: "f-life", label: "Durée de vie", placeholder: "8 000 h" },
  { id: "f-watt", label: "Puissance moyenne", placeholder: "150 W" }
]

const part = (
  name: string,
  price: string,
  lifetime: string,
  usedHours: string
): WearPart => ({
  name,
  price,
  lifetime: `${lifetime} h`,
  usedHours: `${usedHours} h`,
  usage: `${usedHours} / ${lifetime} h`
})

const field = (id: string, label: string, value: string): FormFieldData => ({
  id,
  label,
  value
})

export const printersFixture: PrintersData = {
  printers: [
    {
      id: "voron",
      name: "Voron 2.4 350",
      fields: [
        field("pv-buy", "Prix d’achat", "1 650 €"),
        field("pv-up", "Améliorations", "250 €"),
        field("pv-resale", "Valeur de revente", "400 €"),
        field("pv-life", "Durée de vie", "8 000 h"),
        field("pv-w", "Puissance moyenne", "180 W"),
        field("pv-pre", "Préchauffage", "10 min")
      ],
      alert: "Buse à changer dans environ 25 h (455 h sur 480 h).",
      wearParts: [
        part("Buse", "12 €", "480", "455"),
        part("Plateau PEI", "45 €", "1 500", "620"),
        part("Courroies", "30 €", "3 000", "1 840"),
        part("Ventilateurs", "25 €", "2 000", "1 210"),
        part("Hotend", "60 €", "4 000", "2 390")
      ],
      hourlyCost: "0,28 €/h",
      hourlyDepreciation: "0,19 €/h",
      hourlyWear: "0,09 €/h"
    },
    {
      id: "prusa",
      name: "Prusa MK4S",
      fields: [
        field("pm-buy", "Prix d’achat", "1 100 €"),
        field("pm-up", "Améliorations", "0 €"),
        field("pm-resale", "Valeur de revente", "300 €"),
        field("pm-life", "Durée de vie", "6 000 h"),
        field("pm-w", "Puissance moyenne", "120 W"),
        field("pm-pre", "Préchauffage", "5 min")
      ],
      alert: null,
      wearParts: [
        part("Buse", "15 €", "500", "120"),
        part("Plateau PEI", "40 €", "1 500", "980"),
        part("Courroies", "20 €", "3 000", "980"),
        part("Ventilateurs", "20 €", "2 000", "980")
      ],
      hourlyCost: "0,20 €/h",
      hourlyDepreciation: "0,13 €/h",
      hourlyWear: "0,07 €/h"
    }
  ],
  archived,
  printerForm,
  replacementDate: "9 déc. 2026"
}

export const emptyPrintersFixture: PrintersData = {
  ...printersFixture,
  printers: []
}
