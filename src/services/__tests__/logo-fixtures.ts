// Logos for the tests: a real 1 × 1 PNG and JPEG, an SVG
// (refused: it can hold a script) and a file of a given size.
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

// A PNG of this many bytes: the PNG signature, then zeros.
export const pngOfSize = (size: number) => {
  const bytes = new Uint8Array(size)
  bytes.set(pngLogoBytes.subarray(0, 8))
  return logoFile(bytes, "big.png", "image/png")
}
