import { crc32, deflateSync } from "node:zlib"

// Logos for the tests: a real 1 × 1 PNG and JPEG, an SVG
// (refused: it can hold a script), files with a right signature but a body
// that does not decode, and a file of a given size.
export const pngLogoBytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
)

export const pngLogoDataUrl = `data:image/png;base64,${pngLogoBytes.toString("base64")}`

export const jpegLogoBytes = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAB//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AQH//2Q==",
  "base64"
)

export const jpegLogoDataUrl = `data:image/jpeg;base64,${jpegLogoBytes.toString("base64")}`

export const svgLogoBytes = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
)

export const logoFile = (bytes: Uint8Array, name: string, type = "") =>
  new File([new Uint8Array(bytes)], name, { type })

// A PNG chunk: its length, its type, its data, then the CRC of the type and
// the data.
export const pngChunk = (type: string, data: Uint8Array) => {
  const typeAndData = Buffer.concat([Buffer.from(type, "latin1"), data])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typeAndData))
  return Buffer.concat([length, typeAndData, crc])
}

// The parts of the 1 × 1 PNG: signature, IHDR, IDAT, IEND.
const pngSignature = pngLogoBytes.subarray(0, 8)
const pngHeader = pngLogoBytes.subarray(8, 33)
const pngImageData = pngLogoBytes.subarray(33, 58)
const pngEnd = pngLogoBytes.subarray(58)

// The 1 × 1 PNG whose compressed pixels were damaged: the CRC of its IDAT no
// longer matches, and the renderer of the PDF fails on it.
export const corruptPngLogoBytes = (() => {
  const bytes = Buffer.from(pngLogoBytes)
  for (const index of [45, 46]) bytes[index] = (bytes[index] ?? 0) ^ 0xff
  return bytes
})()

// PNGs with a right signature that do not decode: cut short, with no IHDR,
// with pixels that are no zlib stream (yet a right CRC), with too few pixels,
// with an IHDR of 0 × 0.
export const unreadablePngs = {
  "cut short": pngLogoBytes.subarray(0, 40),
  "signature and zeros": Buffer.concat([pngSignature, Buffer.alloc(100)]),
  "no IHDR": Buffer.concat([pngSignature, pngImageData, pngEnd]),
  "no IEND": Buffer.concat([pngSignature, pngHeader, pngImageData]),
  "damaged pixels": corruptPngLogoBytes,
  "pixels that are no zlib stream": Buffer.concat([
    pngSignature,
    pngHeader,
    pngChunk("IDAT", Buffer.from("not a zlib stream")),
    pngEnd
  ]),
  "too few pixels": Buffer.concat([
    pngSignature,
    pngHeader,
    pngChunk("IDAT", deflateSync(Buffer.from([0, 1, 2]))),
    pngEnd
  ]),
  "0 × 0": Buffer.concat([
    pngSignature,
    pngChunk("IHDR", Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 6, 0, 0, 0])),
    pngImageData,
    pngEnd
  ])
}

// JPEGs with a right signature that do not decode: zeros after the
// signature, cut before its end, without a frame header (SOF).
export const unreadableJpegs = {
  "signature and zeros": Buffer.concat([
    jpegLogoBytes.subarray(0, 3),
    Buffer.alloc(100)
  ]),
  "cut short": jpegLogoBytes.subarray(0, jpegLogoBytes.length - 10),
  "no frame header": Buffer.concat([
    jpegLogoBytes.subarray(0, 2),
    Buffer.from([0xff, 0xd9])
  ])
}

// A real PNG of this many bytes: the 1 × 1 PNG, padded by a private chunk.
export const pngOfSize = (size: number) => {
  const padding = size - pngLogoBytes.length - 12
  const bytes = Buffer.concat([
    pngSignature,
    pngHeader,
    pngChunk("prVt", Buffer.alloc(padding)),
    pngImageData,
    pngEnd
  ])
  return logoFile(bytes, "big.png", "image/png")
}
