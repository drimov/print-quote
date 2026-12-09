import { deflateSync } from "node:zlib"

import { describe, expect, it } from "vite-plus/test"

import { isReadableImage } from "@/lib/logo-image"
import {
  jpegLogoBytes,
  pngChunk,
  pngLogoBytes,
  pngOfSize,
  unreadableJpegs,
  unreadablePngs
} from "@/services/__tests__/logo-fixtures"

// A PNG of these header values and these filtered rows, its pixels deflated.
const png = (header: number[], rows: Uint8Array) =>
  Buffer.concat([
    pngLogoBytes.subarray(0, 8),
    pngChunk("IHDR", Buffer.from(header)),
    pngChunk("IDAT", deflateSync(rows)),
    pngChunk("IEND", Buffer.alloc(0))
  ])

// Width and height on 4 bytes each, then bit depth, color type, compression,
// filter and interlace.
const header = (
  width: number,
  height: number,
  [depth, color, interlace]: [number, number, number]
) => [0, 0, 0, width, 0, 0, 0, height, depth, color, 0, 0, interlace]

describe("isReadableImage", () => {
  it("reads a real PNG and a real JPEG", async () => {
    expect(await isReadableImage(pngLogoBytes, "image/png")).toBe(true)
    expect(await isReadableImage(jpegLogoBytes, "image/jpeg")).toBe(true)
  })

  it("reads a PNG padded by a chunk it does not know", async () => {
    const file = pngOfSize(4096)
    const bytes = new Uint8Array(await file.arrayBuffer())

    expect(await isReadableImage(bytes, "image/png")).toBe(true)
  })

  it("counts the pixels of a PNG from its bit depth, its colors and its interlacing", async () => {
    // 3 × 2 grey on 1 bit: 1 filter byte and 1 byte a row.
    expect(
      await isReadableImage(
        png(header(3, 2, [1, 0, 0]), new Uint8Array(2 * 2)),
        "image/png"
      )
    ).toBe(true)
    // 2 × 2 RGB on 16 bits: 1 filter byte and 12 bytes a row.
    expect(
      await isReadableImage(
        png(header(2, 2, [16, 2, 0]), new Uint8Array(2 * 13)),
        "image/png"
      )
    ).toBe(true)
    // 2 × 2 RGBA, interlaced: Adam7 passes 1 (1 × 1), 6 (1 × 1) and 7 (2 × 1).
    expect(
      await isReadableImage(
        png(header(2, 2, [8, 6, 1]), new Uint8Array(5 + 5 + 9)),
        "image/png"
      )
    ).toBe(true)
  })

  it("refuses a PNG with more pixels than its size, a bit depth its colors cannot have, or a filter that does not exist", async () => {
    expect(
      await isReadableImage(
        png(header(1, 1, [8, 6, 0]), new Uint8Array(6)),
        "image/png"
      )
    ).toBe(false)
    expect(
      await isReadableImage(
        png(header(1, 1, [4, 2, 0]), new Uint8Array(3)),
        "image/png"
      )
    ).toBe(false)
    expect(
      await isReadableImage(
        png(header(1, 1, [8, 0, 0]), Uint8Array.from([5, 0])),
        "image/png"
      )
    ).toBe(false)
  })

  it.each(Object.entries(unreadablePngs))(
    "refuses a PNG %s",
    async (_, bytes) => {
      expect(await isReadableImage(bytes, "image/png")).toBe(false)
    }
  )

  it.each(Object.entries(unreadableJpegs))(
    "refuses a JPEG %s",
    async (_, bytes) => {
      expect(await isReadableImage(bytes, "image/jpeg")).toBe(false)
    }
  )

  it("refuses bytes of the other format", async () => {
    expect(await isReadableImage(pngLogoBytes, "image/jpeg")).toBe(false)
    expect(await isReadableImage(jpegLogoBytes, "image/png")).toBe(false)
  })
})
