import { Data, Effect } from "effect"

import {
  addSlicedFile,
  getSlicedFile,
  type NewSlicedFile,
  type SlicedFile
} from "@/data/sliced-file.repository"
import {
  listQuotablePrinters,
  type QuotablePrinter
} from "@/services/printers.service"
import { isGcodeTooLarge } from "@/services/sliced-file.validator"
import {
  addSpool,
  filamentReference,
  listSpools,
  type SpoolInput,
  type SpoolView
} from "@/services/spool.service"

// The G-code is over 50 Mo.
export class GcodeTooLarge extends Data.TaggedError("GcodeTooLarge")<{}> {}

// The file is not an OrcaSlicer G-code: a value is missing or cannot be read.
export class UnreadableGcode extends Data.TaggedError("UnreadableGcode")<{}> {}

export type PrinterChoice = QuotablePrinter

// A spool offered for a sliced file, ready to show.
export type SpoolChoice = {
  id: number
  name: string
  color: string
  // The file's filament with this spool, in hundredths of g.
  filamentHundredthsGrams: number
  // The weight comes from the volume: the spool's density is not the profile's.
  recalculated: boolean
  // Set when the spool's stock is short for the quantity.
  shortage: { neededHundredthsGrams: number; remainingGrams: number } | null
}

// The spool of the G-code's filament profile (INTENT.md, Fichier tranché):
// recognized by material, brand and color code; to choose among those of the
// same material and brand; or unknown, to create.
export type SpoolMatch =
  | { status: "recognized"; spool: SpoolChoice }
  | { status: "choose"; spools: SpoolChoice[] }
  | { status: "unknown" }

// A sliced file ready to show: its values, the printer recognized by its model
// (null when none matches), the printers to choose from and its spool.
export type SlicedFileView = SlicedFile & {
  printer: PrinterChoice | null
  printers: PrinterChoice[]
  spool: SpoolMatch
}

// "16.65" with 2 decimals → 1665, rounded beyond them; undefined when it is not
// a positive decimal number. Read from the text, never through a float.
function scaled(text: string, decimals: number): number | undefined {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim())
  if (!match) return undefined
  const fraction = (match[2] ?? "").padEnd(decimals + 1, "0")
  const kept = Number(String(match[1]) + fraction.slice(0, decimals))
  return Number(fraction[decimals]) >= 5 ? kept + 1 : kept
}

// "10.00, 1.34" → the sum of each filament's quantity, in hundredths.
function sumOfHundredths(text: string): number | undefined {
  let sum = 0
  for (const part of text.split(",")) {
    const value = scaled(part, 2)
    if (value === undefined) return undefined
    sum += value
  }
  return sum
}

// "1d 2h 3m 4s", "1h 12m 55s", "12m 5s" → seconds.
function seconds(text: string): number | undefined {
  const match = /^(?:(\d+)d\s*)?(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?$/.exec(
    text.trim()
  )
  if (!match || text.trim() === "") return undefined
  return [86400, 3600, 60, 1].reduce(
    (sum, unit, index) => sum + Number(match[index + 1] ?? 0) * unit,
    0
  )
}

// The first profile of a multi-filament value ("PETG;PLA" → "PETG"), unquoted;
// undefined when empty.
function firstText(text: string | undefined): string | undefined {
  const first = text
    ?.split(";")[0]
    ?.trim()
    .replace(/^"(.*)"$/, "$1")
  return first ? first : undefined
}

function whole(text: string | undefined): number | undefined {
  return text !== undefined && /^\d+$/.test(text.trim())
    ? Number(text.trim())
    : undefined
}

function percent(text: string | undefined): number | undefined {
  const match = text === undefined ? null : /^([\d.]+)%$/.exec(text.trim())
  return match?.[1] === undefined ? undefined : scaled(match[1], 0)
}

function flag(text: string | undefined): boolean | undefined {
  if (text?.trim() === "1") return true
  if (text?.trim() === "0") return false
  return undefined
}

const color = (text: string | undefined) => {
  const code = firstText(text)
  return code !== undefined && /^#[0-9a-f]{6}$/i.test(code) ? code : undefined
}

const decimal = (text: string | undefined, decimals: number) =>
  scaled(firstText(text) ?? "", decimals)

const imageTypes: Record<string, string> = {
  PNG: "image/png",
  JPG: "image/jpeg"
}

const threeDExtension = /\.(stl|3mf|obj|step|stp|amf)$/i

type Thumbnail = { pixels: number; dataUrl: string }

// The values of an OrcaSlicer G-code: its "; key = value" lines (footer and
// config), the slicer, the objects on the plate and the largest thumbnail.
function scan(text: string) {
  const values = new Map<string, string>()
  const copies = new Set<string>()
  let slicer: string | undefined
  let firstObject: string | undefined
  let thumbnail: Thumbnail | undefined
  let reading: { type: string; pixels: number; data: string[] } | undefined

  for (const raw of text.split("\n")) {
    const line = raw.trimEnd()
    if (!line.startsWith(";")) continue
    if (reading) {
      if (/^; thumbnail(_\w+)? end$/.test(line)) {
        if (!thumbnail || reading.pixels > thumbnail.pixels)
          thumbnail = {
            pixels: reading.pixels,
            dataUrl: `data:${reading.type};base64,${reading.data.join("")}`
          }
        reading = undefined
      } else reading.data.push(line.slice(1).trim())
      continue
    }
    const begin = /^; thumbnail(?:_(\w+))? begin (\d+)x(\d+) \d+$/.exec(line)
    if (begin) {
      const type = imageTypes[begin[1] ?? "PNG"]
      if (type)
        reading = {
          type,
          pixels: Number(begin[2]) * Number(begin[3]),
          data: []
        }
      continue
    }
    const object = /^; printing object (.+) id:(\d+) copy (\d+)$/.exec(line)
    if (object) {
      firstObject ??= object[1]
      copies.add(`${object[2]}:${object[3]}`)
      continue
    }
    const generated = /^; generated by (.+?) on /.exec(line)
    if (generated) {
      slicer ??= generated[1]
      continue
    }
    const value = /^; (.+?) = (.*)$/.exec(line)
    if (value?.[1] !== undefined && value[2] !== undefined)
      values.set(value[1], value[2])
  }
  return { values, copies, slicer, firstObject, thumbnail }
}

// Reads the values of an OrcaSlicer G-code (INTENT.md, Fichier tranché). Fails
// with UnreadableGcode when one is missing or cannot be read; only the
// thumbnail may be missing.
export function readGcode(
  fileName: string,
  text: string
): Effect.Effect<NewSlicedFile, UnreadableGcode> {
  const { values, copies, slicer, firstObject, thumbnail } = scan(text)
  const get = (key: string) => values.get(key)
  const read = {
    slicer,
    filamentHundredthsMm: sumOrUndefined(get("filament used [mm]")),
    filamentHundredthsCm3: sumOrUndefined(get("filament used [cm3]")),
    filamentHundredthsGrams: sumOrUndefined(get("filament used [g]")),
    printSeconds: secondsOrUndefined(
      get("estimated printing time (normal mode)")
    ),
    material: firstText(get("filament_type")),
    brand: firstText(get("filament_vendor")),
    colorCode: color(get("filament_colour")),
    diameterHundredthsMm: decimal(get("filament_diameter"), 2),
    densityThousandths: decimal(get("filament_density"), 3),
    // A custom printer profile gives no model: it is then chosen by hand.
    printerModel: firstText(get("printer_model")) ?? "",
    supportsEnabled: flag(get("enable_support")),
    supportType: firstText(get("support_type")),
    layerHeightMicrons: decimal(get("layer_height"), 3),
    infillPercent: percent(get("sparse_infill_density")),
    wallLoops: whole(get("wall_loops"))
  }
  if (Object.values(read).some((value) => value === undefined))
    return Effect.fail(new UnreadableGcode())

  const partName = (firstObject ?? fileName.replace(/\.gcode$/i, "")).replace(
    threeDExtension,
    ""
  )
  return Effect.succeed({
    ...(read as { [K in keyof typeof read]: NonNullable<(typeof read)[K]> }),
    fileName,
    partName,
    copies: Math.max(copies.size, 1),
    thumbnail: thumbnail?.dataUrl ?? null
  })
}

function sumOrUndefined(text: string | undefined) {
  return text === undefined ? undefined : sumOfHundredths(text)
}

function secondsOrUndefined(text: string | undefined) {
  return text === undefined ? undefined : seconds(text)
}

// "Voron  2.4 350 " and "voron 2.4 350" are the same model; "PETG " and
// "petg" the same material.
const sameText = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr-FR")

// At the import, the stock is checked for the quantity the quote form starts with.
const firstQuantity = 1

// The file's filament, in hundredths of g: the slicer's weight, or volume ×
// density when the spool has a density other than the profile's (INTENT.md,
// Fichier tranché). A spool without a density takes the profile's.
export function filamentHundredthsGrams(
  file: Pick<
    SlicedFile,
    "filamentHundredthsGrams" | "filamentHundredthsCm3" | "densityThousandths"
  >,
  spoolDensityThousandths: number | null
) {
  if (
    spoolDensityThousandths === null ||
    spoolDensityThousandths === file.densityThousandths
  )
    return file.filamentHundredthsGrams
  return Math.round(
    (file.filamentHundredthsCm3 * spoolDensityThousandths) / 1000
  )
}

function spoolChoice(
  file: SlicedFile,
  spool: SpoolView,
  stock: SpoolView[],
  quantity: number
): SpoolChoice {
  const grams = filamentHundredthsGrams(file, spool.densityThousandths)
  // One part weighs the file's filament / the copies on the plate.
  const needed = Math.round((grams * quantity) / file.copies)
  // The stock of the spool's reference: all its spools.
  const { remainingGrams } = filamentReference(spool, stock)
  return {
    id: spool.id,
    name: spool.name,
    color: spool.color,
    filamentHundredthsGrams: grams,
    recalculated: grams !== file.filamentHundredthsGrams,
    shortage:
      needed > remainingGrams * 100
        ? { neededHundredthsGrams: needed, remainingGrams }
        : null
  }
}

// Finds the spool of the file's filament profile in the stock (never an
// archived spool): same material, brand and color code, the last added of
// them; else those of the same material and brand to choose from; else none.
// Each one is flagged when its reference's stock is short for the quantity.
export function matchSpool(
  file: SlicedFile,
  stock: SpoolView[],
  quantity: number
): SpoolMatch {
  const sameReference = stock.filter(
    (spool) =>
      sameText(spool.material) === sameText(file.material) &&
      sameText(spool.brand) === sameText(file.brand)
  )
  if (sameReference.length === 0) return { status: "unknown" }
  const color = file.colorCode.toLowerCase()
  const sameColor = sameReference.filter(
    (spool) => spool.color.toLowerCase() === color
  )
  const lastId = Math.max(...sameColor.map((spool) => spool.id))
  const recognized = sameColor.find((spool) => spool.id === lastId)
  if (recognized)
    return {
      status: "recognized",
      spool: spoolChoice(file, recognized, stock, quantity)
    }
  return {
    status: "choose",
    spools: sameReference.map((spool) =>
      spoolChoice(file, spool, stock, quantity)
    )
  }
}

// A sliced file ready for a quote: its printer recognized by its model among
// the printers, and its spool found in the stock.
export const slicedFileView = (file: SlicedFile) =>
  Effect.gen(function* () {
    // Only the printers a quote can use: never an archived one.
    const printers = yield* listQuotablePrinters
    const model = sameText(file.printerModel)
    const view: SlicedFileView = {
      ...file,
      // Without a model in the G-code, no printer is recognized.
      printer:
        printers.find(
          (printer) => model !== "" && sameText(printer.model) === model
        ) ?? null,
      printers,
      spool: matchSpool(file, yield* listSpools, firstQuantity)
    }
    return view
  })

// Imports a G-code: refused over 50 Mo, read, kept as a sliced file, its
// printer recognized by its model among the printers.
export const importSlicedFile = (file: File) =>
  Effect.gen(function* () {
    if (isGcodeTooLarge(file.size)) return yield* new GcodeTooLarge()
    const text = yield* Effect.promise(() => file.text())
    const values = yield* readGcode(file.name, text)
    return yield* slicedFileView(yield* addSlicedFile(values))
  })

// The sliced file the screen has just imported: an unknown id is a bug.
const slicedFile = (slicedFileId: number) =>
  Effect.flatMap(getSlicedFile(slicedFileId), (file) =>
    file ? Effect.succeed(file) : Effect.die(`No sliced file ${slicedFileId}`)
  )

// Creates the spool a sliced file asks for, with the density of its filament
// profile, then finds the file's spool again, for the quantity of the form.
export const addSpoolFromSlicedFile = (
  slicedFileId: number,
  spool: SpoolInput,
  quantity: number
) =>
  Effect.gen(function* () {
    const file = yield* slicedFile(slicedFileId)
    yield* addSpool({ ...spool, densityThousandths: file.densityThousandths })
    return matchSpool(file, yield* listSpools, quantity)
  })

// The spool of a sliced file, its stock checked for the quantity typed in the
// quote form.
export const findSpool = (slicedFileId: number, quantity: number) =>
  Effect.gen(function* () {
    const file = yield* slicedFile(slicedFileId)
    return matchSpool(file, yield* listSpools, quantity)
  })
