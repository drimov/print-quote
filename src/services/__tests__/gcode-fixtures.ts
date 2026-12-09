import { readFileSync } from "node:fs"

import type { NewSlicedFile } from "@/data/sliced-file.repository"

// A small synthetic G-code with the header, objects, footer and config keys of
// a real OrcaSlicer 2.4.2 export.
export const sampleGcode = readFileSync(
  "src/services/__tests__/fixtures/sample.gcode",
  "utf8"
)

// The largest of its two thumbnails (8x8 PNG).
export const sampleThumbnail =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAH0lEQVR4nGP4VCCroKChoKCBxmDAKgqVwKqJYSCNAgBYeDDkMGDJcQAAAABJRU5ErkJggg=="

// What the sample G-code reads as, imported as phone-stand.gcode.
export const sampleValues: NewSlicedFile = {
  fileName: "phone-stand.gcode",
  slicer: "OrcaSlicer 2.4.2",
  partName: "phone-stand",
  copies: 2,
  filamentHundredthsMm: 371261,
  filamentHundredthsCm3: 893,
  filamentHundredthsGrams: 1134,
  printSeconds: 2 * 3600 + 5 * 60 + 12,
  material: "PETG",
  brand: "Prusament",
  colorCode: "#F2701D",
  diameterHundredthsMm: 175,
  densityThousandths: 1270,
  printerModel: "Voron 2.4 350",
  supportsEnabled: true,
  supportType: "tree(auto)",
  layerHeightMicrons: 200,
  infillPercent: 25,
  wallLoops: 4,
  thumbnail: sampleThumbnail
}

// A G-code file as the browser sends it.
export function gcodeFile(text = sampleGcode, name = "phone-stand.gcode") {
  return new File([text], name)
}

// A file reported larger than it is, to check the size limit without 50 Mo in memory.
export function fileOfSize(bytes: number, name = "huge.gcode") {
  const file = gcodeFile(sampleGcode, name)
  Object.defineProperty(file, "size", { value: bytes })
  return file
}
