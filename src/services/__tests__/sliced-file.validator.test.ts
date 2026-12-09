import { describe, expect, it } from "vite-plus/test"

import {
  decodeGcodeUpload as decode,
  gcodeMaxBytes,
  isGcodeTooLarge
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
