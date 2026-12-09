import type { FormFieldData } from "@/routes/-components/form-dialog"
import type { ArchivedItem } from "@/routes/-components/list-page-header"
import type { Swatch } from "@/routes/-components/spool-form-dialog"

export type Spool = {
  id: string
  filamentReference: string
  color: string
  // Typed only when the color is out of the palette.
  colorName: string
  remaining: string
  // Share of the net weight left, as the bar's width.
  remainingWidth: string
  netWeight: string
  pricePerKg: string
  alertThreshold: string
  belowThreshold: boolean
  // Values the edit form opens with, by field id.
  formValues: Record<string, string>
}

export type SpoolsData = {
  spools: Spool[]
  archived: ArchivedItem[]
  spoolForm: FormFieldData[]
  weighingForm: FormFieldData[]
  swatches: Swatch[]
  // Color picked when a new spool opens.
  defaultColor: string
}

const archived: ArchivedItem[] = [
  { name: "PLA Sunlu rouge", note: "vide, archivée le 2 déc." }
]

export const spoolForm: FormFieldData[] = [
  { id: "f-mat", label: "Matériau", maxLength: 80, placeholder: "PETG" },
  { id: "f-brand", label: "Marque", maxLength: 80, placeholder: "Prusament" },
  { id: "f-net", label: "Poids de filament", value: "1 000 g" },
  { id: "f-price", label: "Prix d’achat", placeholder: "29,99 €" },
  { id: "f-th", label: "Seuil d’alerte", value: "150 g" }
]

const weighingForm: FormFieldData[] = [
  { id: "f-w", label: "Poids pesé (bobine comprise)", placeholder: "620 g" },
  { id: "f-t", label: "Poids de la bobine vide", value: "210 g" }
]

export const swatches: Swatch[] = [
  { hex: "#f4f4f0", label: "Blanc" },
  { hex: "#2b2b33", label: "Noir" },
  { hex: "#8b8f93", label: "Gris" },
  { hex: "#d32f2f", label: "Rouge" },
  { hex: "#ff7a1a", label: "Orange" },
  { hex: "#f5c518", label: "Jaune" },
  { hex: "#3bb54a", label: "Vert" },
  { hex: "#26a69a", label: "Turquoise" },
  { hex: "#1e66d0", label: "Bleu" },
  { hex: "#7e57c2", label: "Violet" },
  { hex: "#8d6e63", label: "Marron" },
  { hex: "#d8c3a5", label: "Beige" }
]

const spool = (
  id: string,
  [material, brand, colorName]: [string, string, string],
  color: string,
  remaining: string,
  remainingWidth: string,
  pricePerKg: string,
  belowThreshold = false
): Spool => ({
  id,
  filamentReference: `${material} ${brand} ${colorName}`,
  color,
  colorName,
  remaining,
  remainingWidth,
  netWeight: "1 000 g",
  pricePerKg,
  alertThreshold: "150 g",
  belowThreshold,
  formValues: { "f-mat": material, "f-brand": brand, "f-price": pricePerKg }
})

export const spoolsFixture: SpoolsData = {
  spools: [
    spool(
      "s1",
      ["ASA", "Polymaker", "noir"],
      "#1c1e20",
      "410 g",
      "41%",
      "26,50 €"
    ),
    spool(
      "s2",
      ["ABS", "Artillery", "turquoise"],
      "#26a69a",
      "642 g",
      "64.2%",
      "18,90 €"
    ),
    spool(
      "s3",
      ["PETG", "Prusament", "noir galaxie"],
      "#2b2b33",
      "118 g",
      "11.8%",
      "29,99 €",
      true
    ),
    spool(
      "s4",
      ["PETG", "Prusament", "noir galaxie"],
      "#2b2b33",
      "1 000 g",
      "100%",
      "29,99 €"
    ),
    spool(
      "s5",
      ["PETG", "Prusament", "gris"],
      "#8b8f93",
      "905 g",
      "90.5%",
      "29,99 €"
    ),
    spool(
      "s6",
      ["PLA", "Sunlu", "blanc"],
      "#f4f4f0",
      "1 000 g",
      "100%",
      "16,99 €"
    )
  ],
  archived,
  spoolForm,
  weighingForm,
  swatches,
  defaultColor: "#ff7a1a"
}

export const emptySpoolsFixture: SpoolsData = {
  ...spoolsFixture,
  spools: []
}
