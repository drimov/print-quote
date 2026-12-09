import type { FormFieldData } from "@/routes/-components/form-dialog"
import type { ArchivedItem } from "@/routes/-components/list-page-header"

export type Product = {
  id: string
  name: string
  filamentReference: string
  grams: string
  printer: string
  plateTime: string
  copiesPerPlate: number
  // Layer height, infill, walls.
  printSettings: string
  realMargin: string
  unitPrice: string
  // The edit form, filled with the product and its labor minutes.
  form: FormFieldData[]
}

export type ProductsData = {
  products: Product[]
  archived: ArchivedItem[]
  // New product form, its labor minutes prefilled.
  productForm: FormFieldData[]
}

const archived: ArchivedItem[] = [
  { name: "Porte-clés logo", note: "archivé le 12 oct." }
]

const laborSteps = [
  ["f-m1", "Design et réparation (par lot)"],
  ["f-m2", "Préparation dans le slicer (par lot)"],
  ["f-m3", "Lancement (par plateau)"],
  ["f-m4", "Retrait et supports (par pièce)"],
  ["f-m5", "Finition (par pièce)"],
  ["f-m6", "Contrôle qualité (par pièce)"]
] as const

const productFormFields = (
  values: { name: string; gcode: string; margin: string } | null,
  minutes: readonly string[]
): FormFieldData[] => [
  {
    id: "f-pname",
    label: "Nom",
    value: values?.name ?? "",
    maxLength: 80,
    placeholder: "Silencieux long"
  },
  {
    id: "f-gcode",
    label: "G-code du plateau",
    value: values?.gcode ?? "",
    placeholder: "silencieux-long.gcode"
  },
  {
    id: "f-pmargin",
    label: "Marge réelle",
    value: values?.margin ?? "",
    placeholder: "50 %"
  },
  ...laborSteps.map(([id, label], index) => ({
    id,
    label: `${label}, minutes`,
    value: minutes[index]
  }))
]

const productForm = productFormFields(null, [
  "0 min",
  "10 min",
  "5 min",
  "3 min",
  "5 min",
  "2 min"
])

export const productsFixture: ProductsData = {
  products: [
    {
      id: "canon",
      name: "Canon court classique",
      filamentReference: "ABS Artillery turquoise",
      grams: "16,65 g",
      printer: "Voron 2.4 350",
      plateTime: "1 h 13",
      copiesPerPlate: 1,
      printSettings: "0,20 mm · 25 % · 4 parois",
      realMargin: "33 %",
      unitPrice: "20,28 €",
      form: productFormFields(
        { name: "Canon court classique", gcode: "canon.gcode", margin: "33 %" },
        ["0 min", "10 min", "5 min", "2 min", "3 min", "1 min"]
      )
    },
    {
      id: "silencieux",
      name: "Silencieux",
      filamentReference: "PETG Prusament noir galaxie",
      grams: "48 g",
      printer: "Voron 2.4 350",
      plateTime: "3 h 12",
      copiesPerPlate: 2,
      printSettings: "0,20 mm · 15 % · 3 parois",
      realMargin: "50 %",
      unitPrice: "29,39 €",
      form: productFormFields(
        { name: "Silencieux", gcode: "silencieux.gcode", margin: "50 %" },
        ["0 min", "10 min", "5 min", "4 min", "5 min", "2 min"]
      )
    },
    {
      id: "vector",
      name: "Gearbox Vector",
      filamentReference: "PETG Prusament gris",
      grams: "112 g",
      printer: "Voron 2.4 350",
      plateTime: "6 h 30",
      copiesPerPlate: 1,
      printSettings: "0,16 mm · 30 % · 4 parois",
      realMargin: "70 %",
      unitPrice: "136,47 €",
      form: productFormFields(
        { name: "Gearbox Vector", gcode: "vector.gcode", margin: "70 %" },
        ["0 min", "15 min", "5 min", "6 min", "15 min", "5 min"]
      )
    },
    {
      id: "mp7",
      name: "Gearbox MP7",
      filamentReference: "ASA Polymaker noir",
      grams: "95 g",
      printer: "Voron 2.4 350",
      plateTime: "5 h 48",
      copiesPerPlate: 1,
      printSettings: "0,16 mm · 40 % · 5 parois",
      realMargin: "89 %",
      unitPrice: "340,21 €",
      form: productFormFields(
        { name: "Gearbox MP7", gcode: "mp7.gcode", margin: "89 %" },
        ["0 min", "15 min", "5 min", "6 min", "12 min", "5 min"]
      )
    }
  ],
  archived,
  productForm
}

export const emptyProductsFixture: ProductsData = {
  products: [],
  archived,
  productForm
}
