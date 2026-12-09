import { readFileSync } from "node:fs"

// The sample OrcaSlicer G-code of the seed, a copy owned by the data layer
// (the tests keep their own): a phone stand in orange PETG Prusament, two
// copies on the plate, for the Voron.
const sampleGcode = readFileSync(
  new URL("./gcode/sample.gcode", import.meta.url),
  "utf8"
)

// A part of the seed, sliced like the sample with its own filament, weight,
// time and printer.
type Variant = {
  partName: string
  material: string
  brand: string
  colorCode: string
  density: string
  grams: string
  cm3: string
  mm: string
  printTime: string
  printerModel: string
}

// Each value of the sample replaced by the variant's; a value missing from the
// sample fails the seed, never a silently wrong G-code.
function variantGcode(variant: Variant) {
  const replacements: [string, string][] = [
    ["phone-stand", variant.partName],
    ["filament_type = PETG", `filament_type = ${variant.material}`],
    ["filament_vendor = Prusament", `filament_vendor = ${variant.brand}`],
    ["#F2701D", variant.colorCode],
    ["filament_density = 1.27", `filament_density = ${variant.density}`],
    ["filament_density: 1.27", `filament_density: ${variant.density}`],
    ["[g] = 11.34", `[g] = ${variant.grams}`],
    ["[cm3] = 8.93", `[cm3] = ${variant.cm3}`],
    ["[mm] = 3712.61", `[mm] = ${variant.mm}`],
    ["(normal mode) = 2h 5m 12s", `(normal mode) = ${variant.printTime}`],
    ["printer_model = Voron 2.4 350", `printer_model = ${variant.printerModel}`]
  ]
  return replacements.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`No "${from}" in sample.gcode`)
    return text.replaceAll(from, to)
  }, sampleGcode)
}

// The G-codes of the seed, by part name, as exported from OrcaSlicer.
export const gcodesSeed: Record<string, string> = {
  "phone-stand": sampleGcode,
  "garde-main-m4": variantGcode({
    partName: "garde-main-m4",
    material: "ASA",
    brand: "Polymaker",
    colorCode: "#1C1E20",
    density: "1.07",
    grams: "96.30",
    cm3: "90.00",
    mm: "37417.50",
    printTime: "5h 42m 10s",
    printerModel: "Voron 2.4 350"
  }),
  "support-lunette": variantGcode({
    partName: "support-lunette",
    material: "PLA",
    brand: "Sunlu",
    colorCode: "#F4F4F0",
    density: "1.24",
    grams: "34.72",
    cm3: "28.00",
    mm: "11641.00",
    printTime: "1h 48m 30s",
    printerModel: "Prusa MK4S"
  }),
  "boitier-batterie": variantGcode({
    partName: "boitier-batterie",
    material: "ABS",
    brand: "Artillery",
    colorCode: "#26A69A",
    density: "1.04",
    grams: "52.00",
    cm3: "50.00",
    mm: "20787.50",
    printTime: "3h 12m 0s",
    printerModel: "Voron 2.4 350"
  }),
  "chargeur-m4": variantGcode({
    partName: "chargeur-m4",
    material: "PETG",
    brand: "Prusament",
    colorCode: "#2B2B33",
    density: "1.27",
    grams: "63.50",
    cm3: "50.00",
    mm: "20787.50",
    printTime: "2h 55m 40s",
    printerModel: "Prusa MK4S"
  })
}
