import { crc32, createInflate } from "node:zlib"

// Whether the bytes of a logo really decode as the image their signature
// announces, not only start like one (issue #227). Read from the PNG and JPEG
// specifications, without a dependency:
// - a PNG: every chunk whole with its right CRC, an IHDR first with values the
//   format allows, a PLTE for a palette, IDAT, an IEND; its pixels inflate to
//   exactly the rows its header announces, each starting with a known filter;
// - a JPEG: every segment whole up to its end (EOI), a frame header (SOF) of a
//   width and height above 0, then a scan (SOS). Its compressed pixels are
//   not decoded: the PDF embeds them as they are (DCTDecode).
// Server only: it reads the bytes with node:zlib.
export async function isReadableImage(
  bytes: Uint8Array,
  mimeType: string
): Promise<boolean> {
  if (mimeType === "image/png") return isReadablePng(bytes)
  if (mimeType === "image/jpeg") return isReadableJpeg(bytes)
  return false
}

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

// The bit depths each color type allows, and its channels.
const pngColorTypes: Record<number, { depths: number[]; channels: number }> = {
  0: { depths: [1, 2, 4, 8, 16], channels: 1 },
  2: { depths: [8, 16], channels: 3 },
  3: { depths: [1, 2, 4, 8], channels: 1 },
  4: { depths: [8, 16], channels: 2 },
  6: { depths: [8, 16], channels: 4 }
}

// The 7 passes of an interlaced PNG (Adam7): first column and row, then the
// step between columns and between rows.
const adam7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2]
] as const

type PngHeader = {
  width: number
  height: number
  depth: number
  colorType: number
  interlaced: boolean
}

// A group of rows of the same length (a whole image, or an Adam7 pass): the
// bytes of a row, its filter byte included.
type RowGroup = { rowBytes: number; rows: number }

function readPngHeader(data: Uint8Array): PngHeader | undefined {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const width = view.getUint32(0)
  const height = view.getUint32(4)
  const [depth = 0, colorType = 0, compression, filter, interlace] =
    data.subarray(8)
  const color = pngColorTypes[colorType]
  if (
    width === 0 ||
    height === 0 ||
    width > 0x7fffffff ||
    height > 0x7fffffff ||
    !color?.depths.includes(depth) ||
    compression !== 0 ||
    filter !== 0 ||
    (interlace !== 0 && interlace !== 1)
  )
    return undefined
  return { width, height, depth, colorType, interlaced: interlace === 1 }
}

// The rows the pixels of this header inflate to.
function pngRows({
  width,
  height,
  depth,
  colorType,
  interlaced
}: PngHeader): RowGroup[] {
  const bitsPerPixel = depth * (pngColorTypes[colorType]?.channels ?? 0)
  const group = (columns: number, rows: number) => ({
    rowBytes: 1 + Math.ceil((columns * bitsPerPixel) / 8),
    rows
  })
  if (!interlaced) return [group(width, height)]
  return adam7
    .map(([x, y, dx, dy]) =>
      group(Math.ceil((width - x) / dx), Math.ceil((height - y) / dy))
    )
    .filter(({ rowBytes, rows }) => rowBytes > 1 && rows > 0)
}

async function isReadablePng(bytes: Uint8Array): Promise<boolean> {
  if (!pngSignature.every((byte, index) => bytes[index] === byte)) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let header: PngHeader | undefined
  let palette = false
  let ended = false
  const pixels: Uint8Array[] = []
  for (let offset = 8; !ended;) {
    if (offset + 12 > bytes.length) return false
    const length = view.getUint32(offset)
    const dataEnd = offset + 8 + length
    if (dataEnd + 4 > bytes.length) return false
    if (crc32(bytes.subarray(offset + 4, dataEnd)) !== view.getUint32(dataEnd))
      return false
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const data = bytes.subarray(offset + 8, dataEnd)
    if (type === "IHDR") {
      if (header || length !== 13) return false
      header = readPngHeader(data)
      if (!header) return false
    } else if (!header) return false
    else if (type === "PLTE") palette = true
    else if (type === "IDAT") pixels.push(data)
    else if (type === "IEND") ended = true
    offset = dataEnd + 4
  }
  if (!header || pixels.length === 0) return false
  if (header.colorType === 3 && !palette) return false
  return inflatesToRows(Buffer.concat(pixels), pngRows(header))
}

// Whether these compressed pixels inflate to exactly these rows, each
// starting with one of the 5 filters. Read as a stream: a small file
// announcing a huge image is never held in memory.
async function inflatesToRows(
  compressed: Uint8Array,
  groups: RowGroup[]
): Promise<boolean> {
  const inflater = createInflate()
  inflater.end(compressed)
  let group = 0
  let row = 0
  let inRow = 0
  try {
    for await (const chunk of inflater as AsyncIterable<Buffer>) {
      for (let index = 0; index < chunk.length;) {
        const current = groups[group]
        if (!current) return false
        if (inRow === 0 && (chunk[index] ?? 0) > 4) return false
        const taken = Math.min(current.rowBytes - inRow, chunk.length - index)
        index += taken
        inRow += taken
        if (inRow === current.rowBytes) {
          inRow = 0
          row += 1
          if (row === current.rows) {
            group += 1
            row = 0
          }
        }
      }
    }
  } catch {
    return false
  } finally {
    inflater.destroy()
  }
  return group === groups.length && inRow === 0
}

// Frame headers (SOF): C0 to CF, but DHT (C4), JPG (C8) and DAC (CC).
const isFrameHeader = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)

// Markers without a length: TEM and the restart markers.
const isStandalone = (marker: number) =>
  marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)

function isReadableJpeg(bytes: Uint8Array): boolean {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let frame = false
  let scan = false
  let offset = 2
  while (offset + 2 <= bytes.length) {
    if (bytes[offset] !== 0xff) return false
    // Fill bytes before a marker.
    while (bytes[offset + 1] === 0xff) offset += 1
    const marker = bytes[offset + 1] ?? 0
    offset += 2
    if (marker === 0xd9) return frame && scan
    if (isStandalone(marker)) continue
    if (offset + 2 > bytes.length) return false
    const length = view.getUint16(offset)
    if (length < 2 || offset + length > bytes.length) return false
    if (isFrameHeader(marker)) {
      const components = bytes[offset + 7] ?? 0
      if (
        frame ||
        length < 8 ||
        view.getUint16(offset + 3) === 0 ||
        view.getUint16(offset + 5) === 0 ||
        ![1, 3, 4].includes(components) ||
        length !== 8 + 3 * components
      )
        return false
      frame = true
    }
    offset += length
    if (marker === 0xda) {
      if (!frame) return false
      scan = true
      // The compressed pixels, up to the next marker: a 0xFF in them is
      // followed by 0x00 (stuffing), a restart marker or another 0xFF.
      while (offset < bytes.length) {
        const next = bytes[offset + 1] ?? 0
        if (
          bytes[offset] === 0xff &&
          next !== 0x00 &&
          next !== 0xff &&
          !isStandalone(next)
        )
          break
        offset += 1
      }
    }
  }
  return false
}
