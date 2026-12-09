import { describe, expect, it } from "vite-plus/test"

import {
  decodeGcodeUpload as decode,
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
