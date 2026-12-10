import { Effect } from "effect"
import { describe, expect, it } from "vite-plus/test"

import { sampleGcode } from "@/services/__tests__/gcode-fixtures"
import { readGcode } from "@/services/sliced-file.service"
import {
  decodeGcodeUpload as decode,
  gcodeComments,
  gcodeMaxBytes,
  isGcodeTooLarge,
  spoolFromSlicedFileValidator,
  spoolMatchValidator
} from "@/services/sliced-file.validator"

describe("isGcodeTooLarge", () => {
  it("accepts a G-code of 50 Mo and refuses one byte more", () => {
    expect(gcodeMaxBytes).toBe(50 * 1024 * 1024)
    expect(isGcodeTooLarge(1200)).toBe(false)
    expect(isGcodeTooLarge(gcodeMaxBytes)).toBe(false)
    expect(isGcodeTooLarge(gcodeMaxBytes + 1)).toBe(true)
  })
})

describe("gcodeComments", () => {
  // The sample with 100 000 moves of the printer between its comments, as a
  // real plate: the bulk of a G-code.
  const moves = Array.from(
    { length: 100_000 },
    (_, index) => `G1 X${index % 200} Y${index % 180} E0.0421`
  ).join("\n")
  const [head, ...rest] = sampleGcode.split("\n")
  const plate = [head, moves, ...rest, "M84"].join("\n")

  it("keeps only the comment lines, a fraction of the plate", () => {
    const comments = gcodeComments(plate)

    expect(comments.split("\n").every((line) => line.startsWith(";"))).toBe(
      true
    )
    expect(comments.length).toBeLessThan(plate.length / 100)
  })

  it("reads the same values as the whole G-code", () => {
    const whole = Effect.runSync(readGcode("plate.gcode", plate))

    expect(
      Effect.runSync(readGcode("plate.gcode", gcodeComments(plate)))
    ).toEqual(whole)
  })

  it("reads the same values from a plate with \\r\\n line endings", () => {
    const crlf = plate.replaceAll("\n", "\r\n")

    expect(
      Effect.runSync(readGcode("plate.gcode", gcodeComments(crlf)))
    ).toEqual(Effect.runSync(readGcode("plate.gcode", plate)))
  })
})

describe("gcodeUploadSchema", () => {
  it("reads the file sent in the form", () => {
    const file = new File(["; G-code"], "part.gcode")
    const form = new FormData()
    form.set("file", file)

    const decoded = decode(form)

    expect(decoded).toBeInstanceOf(File)
    expect(decoded.name).toBe("part.gcode")
  })

  it("refuses a form without a file", () => {
    const form = new FormData()
    form.set("file", "not a file")

    expect(() => decode(form)).toThrow()
    expect(() => decode(new FormData())).toThrow()
    expect(() => decode({ file: "part.gcode" })).toThrow()
  })
})

describe("spoolFromSlicedFileValidator", () => {
  const spool = {
    material: "PETG",
    brand: "Prusament",
    colorName: "orange vif",
    color: "#f2701d",
    purchasePriceCents: 2999
  }
  const validate = (input: unknown) => {
    const result = spoolFromSlicedFileValidator["~standard"].validate(input)
    if (result instanceof Promise) throw new Error("Unexpected async schema")
    return result
  }

  it("takes the sliced file, the spool typed in the form, never a density, and the quantity", () => {
    expect(
      validate({
        slicedFileId: 3,
        spool: { ...spool, densityThousandths: 900 },
        quantity: 12
      })
    ).toEqual({ value: { slicedFileId: 3, spool, quantity: 12 } })
  })

  it("refuses a quantity out of 1 to 999 or not whole", () => {
    for (const quantity of [0, 1000, 2.5, undefined])
      expect(
        validate({ slicedFileId: 3, spool, quantity }).issues
      ).toBeDefined()
  })

  it("refuses a sliced file id that is not a whole number above 0", () => {
    for (const slicedFileId of [0, 1.5, "3", undefined])
      expect(
        validate({ slicedFileId, spool, quantity: 1 }).issues
      ).toBeDefined()
  })

  it("refuses a spool the form refuses", () => {
    expect(
      validate({
        slicedFileId: 3,
        spool: { ...spool, purchasePriceCents: 0 },
        quantity: 1
      }).issues
    ).toBeDefined()
  })
})

describe("spoolMatchValidator", () => {
  const validate = (input: unknown) => {
    const result = spoolMatchValidator["~standard"].validate(input)
    if (result instanceof Promise) throw new Error("Unexpected async schema")
    return result
  }

  it("takes the sliced file and the quantity typed in the quote form", () => {
    expect(validate({ slicedFileId: 3, quantity: 999 })).toEqual({
      value: { slicedFileId: 3, quantity: 999 }
    })
  })

  it("refuses a sliced file id below 1, or a quantity out of 1 to 999 or not whole", () => {
    for (const input of [
      { slicedFileId: 0, quantity: 1 },
      { slicedFileId: 3, quantity: 0 },
      { slicedFileId: 3, quantity: 1000 },
      { slicedFileId: 3, quantity: 2.5 },
      { slicedFileId: 3 }
    ])
      expect(validate(input).issues, JSON.stringify(input)).toBeDefined()
  })
})
