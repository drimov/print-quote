import { Effect, Result } from "effect"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  archivePrinter,
  resetPrintersFake
} from "@/data/printers.repository.fake"
import {
  fakeSlicedFileRows,
  resetSlicedFilesFake
} from "@/data/sliced-file.repository.fake"
import type { Spool } from "@/data/spool.repository"
import { fakeSpoolRows, resetSpoolsFake } from "@/data/spool.repository.fake"
import {
  fileOfSize,
  gcodeFile,
  sampleGcode,
  sampleValues
} from "@/services/__tests__/gcode-fixtures"
import {
  addSpoolFromSlicedFile,
  filamentHundredthsGrams,
  findSpool,
  GcodeTooLarge,
  importSlicedFile,
  matchSpool,
  readGcode,
  UnreadableGcode
} from "@/services/sliced-file.service"
import { gcodeMaxBytes } from "@/services/sliced-file.validator"
import { listSpools } from "@/services/spool.service"

vi.mock(
  "@/data/printers.repository",
  () => import("@/data/printers.repository.fake")
)
vi.mock(
  "@/data/sliced-file.repository",
  () => import("@/data/sliced-file.repository.fake")
)
vi.mock("@/data/spool.repository", () => import("@/data/spool.repository.fake"))

import { runOnFakes as run } from "@/services/__tests__/run-on-fakes"

const printer = (model: string) => ({
  model,
  purchasePriceCents: 165000,
  upgradesCents: 0,
  resaleValueCents: 0,
  lifetimeMinutes: 8000 * 60,
  powerWatts: 180,
  preheatMinutes: 10
})

beforeEach(() => {
  resetPrintersFake()
  resetSlicedFilesFake()
  resetSpoolsFake()
})

// A spool of the stock: 1 000 g, no density of its own unless given.
const spoolRow = (
  id: number,
  material: string,
  brand: string,
  colorName: string,
  color: string,
  more: Partial<Spool> = {}
): Spool => ({
  id,
  material,
  brand,
  colorName,
  color,
  netWeightGrams: 1000,
  purchasePriceCents: 2999,
  alertThresholdGrams: 150,
  densityThousandths: null,
  archivedAt: null,
  ...more
})

// The sample G-code as kept: PETG Prusament #F2701D, 2 copies, 8,93 cm³ at
// 1,27 g/cm³ = 11,34 g.
const sliced = { id: 1, ...sampleValues }

// The spools in stock, as the service lists them.
async function stockOf(rows: Spool[]) {
  resetSpoolsFake(rows)
  return run(listSpools)
}

const read = (text: string, fileName = "phone-stand.gcode") =>
  Effect.runSync(Effect.result(readGcode(fileName, text)))

function readValues(text: string, fileName?: string) {
  const result = read(text, fileName)
  if (Result.isFailure(result)) throw new Error("The G-code was not read")
  return result.success
}

// The sample with one line replaced, or removed when `by` is empty.
const replaceLine = (line: string, by: string) => {
  expect(sampleGcode).toContain(line)
  return sampleGcode.replace(`${line}\n`, by === "" ? "" : `${by}\n`)
}

const expectUnreadable = (text: string) => {
  const result = read(text)
  expect(Result.isFailure(result)).toBe(true)
  if (Result.isFailure(result))
    expect(result.failure).toBeInstanceOf(UnreadableGcode)
}

describe("readGcode", () => {
  it("reads every value of an OrcaSlicer G-code and keeps its largest thumbnail", () => {
    expect(readValues(sampleGcode)).toEqual(sampleValues)

    // The largest is kept whatever the order of the thumbnails.
    const small =
      /; THUMBNAIL_BLOCK_START\n\n;\n; thumbnail begin 4x4[\s\S]*?; THUMBNAIL_BLOCK_END\n/
    const block = small.exec(sampleGcode)?.[0] ?? ""
    const largeFirst = sampleGcode
      .replace(block, "")
      .replace("EXCLUDE_OBJECT_DEFINE", `${block}\nEXCLUDE_OBJECT_DEFINE`)
    expect(block).not.toBe("")
    expect(readValues(largeFirst).thumbnail).toBe(sampleValues.thumbnail)
  })

  it("reads the supports and print settings shown as 0,20 mm · 25 % · 4 parois", () => {
    const values = readValues(sampleGcode)

    expect(values.supportsEnabled).toBe(true)
    expect(values.supportType).toBe("tree(auto)")
    expect(values.layerHeightMicrons).toBe(200)
    expect(values.infillPercent).toBe(25)
    expect(values.wallLoops).toBe(4)
  })

  it("reads supports turned off", () => {
    const values = readValues(
      replaceLine("; enable_support = 1", "; enable_support = 0")
    )

    expect(values.supportsEnabled).toBe(false)
  })

  it("counts each copy of the plate once and names the part after its STL without extension", () => {
    const values = readValues(sampleGcode)

    expect(values.copies).toBe(2)
    expect(values.partName).toBe("phone-stand")
  })

  it("names the part after a 3MF object too", () => {
    const values = readValues(
      sampleGcode.replaceAll("phone-stand.stl", "Stand v2.3mf")
    )

    expect(values.partName).toBe("Stand v2")
  })

  it("counts one copy and names the part after the file without object labels", () => {
    const text = sampleGcode
      .split("\n")
      .filter((line) => !line.includes("printing object"))
      .join("\n")

    const values = readValues(text, "bracket-left.gcode")

    expect(values.copies).toBe(1)
    expect(values.partName).toBe("bracket-left")
    expect(values.fileName).toBe("bracket-left.gcode")
  })

  it("reads a print time of days, or of minutes only", () => {
    const time = "; estimated printing time (normal mode) = 2h 5m 12s"

    expect(
      readValues(
        replaceLine(
          time,
          "; estimated printing time (normal mode) = 1d 2h 3m 4s"
        )
      ).printSeconds
    ).toBe(93784)
    expect(
      readValues(
        replaceLine(time, "; estimated printing time (normal mode) = 12m 5s")
      ).printSeconds
    ).toBe(725)
  })

  it("keeps the first filament profile and adds up the filament of each one", () => {
    let text = replaceLine(
      "; filament_type = PETG",
      "; filament_type = PETG;PLA"
    )
    text = text.replace(
      "; filament_vendor = Prusament\n",
      "; filament_vendor = Prusament;Generic\n"
    )
    text = text.replace(
      "; filament_colour = #F2701D\n",
      "; filament_colour = #F2701D;#FFFFFF\n"
    )
    text = text.replace(
      "; filament used [g] = 11.34\n",
      "; filament used [g] = 10.00, 2.05\n"
    )
    text = text.replace(
      "; filament_density = 1.27\n",
      "; filament_density = 1.2745;1.24\n"
    )

    const values = readValues(text)

    expect(values.densityThousandths).toBe(1275)
    expect(values.material).toBe("PETG")
    expect(values.brand).toBe("Prusament")
    expect(values.colorCode).toBe("#F2701D")
    expect(values.filamentHundredthsGrams).toBe(1205)
  })

  it("has no thumbnail when the G-code has none", () => {
    const text = sampleGcode.replace(
      /; THUMBNAIL_BLOCK_START[\s\S]*; THUMBNAIL_BLOCK_END\n/,
      ""
    )

    expect(readValues(text).thumbnail).toBeNull()
    // A QOI thumbnail cannot be shown: it is not kept.
    const qoiOnly = sampleGcode.replaceAll(
      "; thumbnail begin",
      "; thumbnail_QOI begin"
    )
    expect(readValues(qoiOnly).thumbnail).toBeNull()
  })

  it("keeps a JPG thumbnail as a JPEG image", () => {
    const text = sampleGcode
      .replaceAll("; thumbnail begin", "; thumbnail_JPG begin")
      .replaceAll("; thumbnail end", "; thumbnail_JPG end")

    expect(readValues(text).thumbnail).toMatch(/^data:image\/jpeg;base64,iVBOR/)
  })

  it("refuses a G-code that misses a value", () => {
    expectUnreadable(replaceLine("; wall_loops = 4", ""))
    expectUnreadable(replaceLine("; filament_diameter = 1.75", ""))
    expectUnreadable(replaceLine("; filament used [g] = 11.34", ""))
    expectUnreadable(
      replaceLine("; estimated printing time (normal mode) = 2h 5m 12s", "")
    )
    expectUnreadable(
      replaceLine(
        "; generated by OrcaSlicer 2.4.2 on 2026-12-09 at 09:12:40",
        ""
      )
    )
  })

  it("refuses a G-code with a value it cannot read", () => {
    expectUnreadable(
      replaceLine("; layer_height = 0.2", "; layer_height = thin")
    )
    expectUnreadable(
      replaceLine(
        "; filament used [g] = 11.34",
        "; filament used [g] = 11.34, ?"
      )
    )
    expectUnreadable(
      replaceLine("; filament_colour = #F2701D", "; filament_colour = orange")
    )
    expectUnreadable(
      replaceLine(
        "; estimated printing time (normal mode) = 2h 5m 12s",
        "; estimated printing time (normal mode) = soon"
      )
    )
    expectUnreadable(
      replaceLine(
        "; sparse_infill_density = 25%",
        "; sparse_infill_density = 1e3%"
      )
    )
  })

  it("refuses a file that is not a G-code", () => {
    expectUnreadable("Shopping list\n- PETG\n")
  })
})

describe("importSlicedFile", () => {
  it("keeps the values read and recognizes the printer by its model", async () => {
    resetPrintersFake([printer("Prusa MK4S"), printer("Voron 2.4 350")])

    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(fakeSlicedFileRows()).toEqual([{ id: view.id, ...sampleValues }])
    expect(view).toMatchObject(sampleValues)
    expect(view.printer).toEqual({ id: 2, model: "Voron 2.4 350" })
    expect(view.printers).toEqual([
      { id: 1, model: "Prusa MK4S" },
      { id: 2, model: "Voron 2.4 350" }
    ])
  })

  it("recognizes the model whatever its case and extra spaces", async () => {
    resetPrintersFake([printer(" voron  2.4 350")])

    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(view.printer).toEqual({ id: 1, model: " voron  2.4 350" })
  })

  it("lets the printer be chosen when no model matches", async () => {
    resetPrintersFake([printer("Prusa MK4S")])

    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(view.printer).toBeNull()
    expect(view.printers).toEqual([{ id: 1, model: "Prusa MK4S" }])
    expect(view.printerModel).toBe("Voron 2.4 350")
  })

  it("never recognizes nor offers an archived printer", async () => {
    resetPrintersFake([printer("Voron 2.4 350"), printer("Prusa MK4S")])
    await run(archivePrinter(1, new Date("2026-12-01T10:00:00Z")))

    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(view.printer).toBeNull()
    expect(view.printers).toEqual([{ id: 2, model: "Prusa MK4S" }])
  })

  it("lets the printer be chosen when the G-code gives no model, empty or missing", async () => {
    resetPrintersFake([printer("Prusa MK4S")])
    const line = "; printer_model = Voron 2.4 350"
    const empty = replaceLine(line, "; printer_model = ")
    const missing = replaceLine(line, "")

    for (const text of [empty, missing]) {
      const view = await run(Effect.orDie(importSlicedFile(gcodeFile(text))))

      expect(view.printerModel).toBe("")
      expect(view.printer).toBeNull()
      expect(view.printers).toEqual([{ id: 1, model: "Prusa MK4S" }])
    }
  })

  it("refuses a file over 50 Mo and keeps nothing", async () => {
    const error = await run(
      importSlicedFile(fileOfSize(gcodeMaxBytes + 1)).pipe(
        Effect.flip,
        Effect.orDie
      )
    )

    expect(error).toBeInstanceOf(GcodeTooLarge)
    expect(fakeSlicedFileRows()).toEqual([])
  })

  it("accepts a file of 50 Mo exactly", async () => {
    const view = await run(
      Effect.orDie(importSlicedFile(fileOfSize(gcodeMaxBytes, "max.gcode")))
    )

    expect(view.fileName).toBe("max.gcode")
  })

  it("refuses a file it cannot read and keeps nothing", async () => {
    const error = await run(
      importSlicedFile(gcodeFile("hello", "notes.txt")).pipe(
        Effect.flip,
        Effect.orDie
      )
    )

    expect(error).toBeInstanceOf(UnreadableGcode)
    expect(fakeSlicedFileRows()).toEqual([])
  })
})

describe("filamentHundredthsGrams", () => {
  it("keeps the slicer's weight for a spool without a density or with the profile's", () => {
    expect(filamentHundredthsGrams(sliced, null)).toBe(1134)
    expect(filamentHundredthsGrams(sliced, 1270)).toBe(1134)
  })

  it("recalculates the weight from the volume for a spool of another density", () => {
    expect(filamentHundredthsGrams(sliced, 1240)).toBe(1107)
    expect(
      filamentHundredthsGrams(
        { ...sliced, filamentHundredthsGrams: 982, densityThousandths: 1100 },
        1270
      )
    ).toBe(1134)
  })
})

describe("matchSpool", () => {
  it("chooses the spool of the same material, brand and color code", async () => {
    const stock = await stockOf([
      spoolRow(1, "PETG", "Prusament", "noir", "#2b2b33"),
      spoolRow(2, " petg ", "PRUSAMENT", "orange", "#f2701d")
    ])

    expect(matchSpool(sliced, stock, 1)).toEqual({
      status: "recognized",
      spool: {
        id: 2,
        name: " petg  PRUSAMENT orange",
        color: "#f2701d",
        filamentHundredthsGrams: 1134,
        recalculated: false,
        shortage: null
      }
    })
  })

  it("chooses the last added of several spools of the same reference", async () => {
    const stock = await stockOf([
      spoolRow(1, "PETG", "Prusament", "orange", "#F2701D"),
      spoolRow(2, "PETG", "Prusament", "orange", "#F2701D")
    ])

    expect(matchSpool(sliced, stock, 1)).toMatchObject({
      status: "recognized",
      spool: { id: 2 }
    })
  })

  it("lets the spool be chosen among those of the same material and brand in another color", async () => {
    const stock = await stockOf([
      spoolRow(1, "PETG", "Prusament", "noir", "#2b2b33"),
      spoolRow(2, "PLA", "Prusament", "orange", "#f2701d"),
      spoolRow(3, "PETG", "Sunlu", "orange", "#f2701d"),
      spoolRow(4, "PETG", "Prusament", "bleu", "#1e66d0")
    ])

    const match = matchSpool(sliced, stock, 1)

    expect(match).toEqual({
      status: "choose",
      spools: [
        {
          id: 4,
          name: "PETG Prusament bleu",
          color: "#1e66d0",
          filamentHundredthsGrams: 1134,
          recalculated: false,
          shortage: null
        },
        {
          id: 1,
          name: "PETG Prusament noir",
          color: "#2b2b33",
          filamentHundredthsGrams: 1134,
          recalculated: false,
          shortage: null
        }
      ]
    })
  })

  it("finds no spool without one of the same material and brand", async () => {
    expect(matchSpool(sliced, await stockOf([]), 1)).toEqual({
      status: "unknown"
    })
    const stock = await stockOf([
      spoolRow(1, "PLA", "Prusament", "orange", "#f2701d"),
      spoolRow(2, "PETG", "Sunlu", "orange", "#f2701d")
    ])
    expect(matchSpool(sliced, stock, 1)).toEqual({ status: "unknown" })
  })

  it("flags a spool whose stock is short for the quantity: one part's weight times the quantity", async () => {
    // One part: 11,34 g / 2 copies = 5,67 g.
    const short = await stockOf([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        netWeightGrams: 5
      })
    ])
    expect(matchSpool(sliced, short, 1)).toMatchObject({
      spool: { shortage: { neededHundredthsGrams: 567, remainingGrams: 5 } }
    })

    const enough = await stockOf([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        netWeightGrams: 6
      })
    ])
    expect(matchSpool(sliced, enough, 1)).toMatchObject({
      spool: { shortage: null }
    })
    expect(matchSpool(sliced, enough, 4)).toMatchObject({
      spool: { shortage: { neededHundredthsGrams: 2268, remainingGrams: 6 } }
    })
  })

  it("weighs the need against the stock of the whole reference", async () => {
    // One part: 5,67 g; two spools of the reference with 3 g each.
    const stock = await stockOf([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        netWeightGrams: 3
      }),
      spoolRow(2, "PETG", "Prusament", "orange", "#F2701D", {
        netWeightGrams: 3
      })
    ])

    expect(matchSpool(sliced, stock, 1)).toMatchObject({
      spool: { id: 2, shortage: null }
    })
    expect(matchSpool(sliced, stock, 2)).toMatchObject({
      spool: {
        id: 2,
        shortage: { neededHundredthsGrams: 1134, remainingGrams: 6 }
      }
    })
  })

  it("finds the stock enough when it holds exactly what is needed", async () => {
    const stock = await stockOf([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        netWeightGrams: 5
      })
    ])
    const fivegrams = { ...sliced, copies: 1, filamentHundredthsGrams: 500 }

    expect(matchSpool(fivegrams, stock, 1)).toMatchObject({
      spool: { shortage: null }
    })
  })

  it("gives the weight recalculated from the volume for a spool of another density", async () => {
    const stock = await stockOf([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        densityThousandths: 1100,
        netWeightGrams: 4
      })
    ])

    expect(matchSpool(sliced, stock, 1)).toMatchObject({
      spool: {
        filamentHundredthsGrams: 982,
        recalculated: true,
        shortage: { neededHundredthsGrams: 491, remainingGrams: 4 }
      }
    })
  })
})

describe("importSlicedFile and the spool", () => {
  it("recognizes the spool of the G-code's filament profile in the stock", async () => {
    resetSpoolsFake([spoolRow(1, "PETG", "Prusament", "orange", "#f2701d")])

    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(view.spool).toMatchObject({
      status: "recognized",
      spool: { id: 1, name: "PETG Prusament orange" }
    })
  })

  it("never recognizes an archived spool", async () => {
    resetSpoolsFake([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        archivedAt: new Date("2026-12-01T10:00:00Z")
      })
    ])

    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(view.spool).toEqual({ status: "unknown" })
  })
})

describe("addSpoolFromSlicedFile", () => {
  const typed = {
    material: "PETG",
    brand: "Prusament",
    colorName: "orange vif",
    color: "#f2701d",
    purchasePriceCents: 2999
  }

  it("adds the spool with the density of the G-code's profile, then recognizes it", async () => {
    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    const match = await run(addSpoolFromSlicedFile(view.id, typed, 1))

    expect(fakeSpoolRows()).toEqual([
      {
        id: 1,
        ...typed,
        netWeightGrams: 1000,
        alertThresholdGrams: 150,
        densityThousandths: 1270,
        archivedAt: null
      }
    ])
    expect(match).toEqual({
      status: "recognized",
      spool: {
        id: 1,
        name: "PETG Prusament orange vif",
        color: "#f2701d",
        filamentHundredthsGrams: 1134,
        recalculated: false,
        shortage: null
      }
    })
  })

  it("lets the next G-code with the same values find the spool created", async () => {
    const first = await run(Effect.orDie(importSlicedFile(gcodeFile())))
    await run(addSpoolFromSlicedFile(first.id, typed, 1))

    const next = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(next.spool).toMatchObject({
      status: "recognized",
      spool: { id: 1, name: "PETG Prusament orange vif" }
    })
  })

  it("leaves a spool created in another color to choose", async () => {
    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    const match = await run(
      addSpoolFromSlicedFile(view.id, { ...typed, color: "#1e66d0" }, 1)
    )

    expect(match).toMatchObject({
      status: "choose",
      spools: [{ id: 1, color: "#1e66d0" }]
    })
  })

  it("checks the stock of the spool created for the quantity of the form", async () => {
    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    const match = await run(
      addSpoolFromSlicedFile(view.id, { ...typed, netWeightGrams: 10 }, 2)
    )

    expect(match).toMatchObject({
      status: "recognized",
      spool: { shortage: { neededHundredthsGrams: 1134, remainingGrams: 10 } }
    })
  })

  it("fails, adding nothing, for a sliced file that does not exist", async () => {
    await expect(run(addSpoolFromSlicedFile(99, typed, 1))).rejects.toThrow()
    expect(fakeSpoolRows()).toEqual([])
  })
})

describe("findSpool", () => {
  it("finds the spool of the sliced file again, its stock checked for the quantity", async () => {
    resetSpoolsFake([
      spoolRow(1, "PETG", "Prusament", "orange", "#f2701d", {
        netWeightGrams: 10
      })
    ])
    const view = await run(Effect.orDie(importSlicedFile(gcodeFile())))

    expect(await run(findSpool(view.id, 1))).toMatchObject({
      status: "recognized",
      spool: { id: 1, shortage: null }
    })
    expect(await run(findSpool(view.id, 2))).toMatchObject({
      status: "recognized",
      spool: {
        id: 1,
        shortage: { neededHundredthsGrams: 1134, remainingGrams: 10 }
      }
    })
  })

  it("dies for a sliced file that does not exist", async () => {
    await expect(run(findSpool(99, 1))).rejects.toThrow("No sliced file 99")
  })
})
