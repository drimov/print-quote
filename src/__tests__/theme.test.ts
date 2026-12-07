import { readFileSync } from "node:fs"

import { describe, expect, it } from "vite-plus/test"

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8")

const tokensOf = (selector: string) => {
  const block = new RegExp(String.raw`(?:^|\n)${selector}\s*\{([^}]*)\}`).exec(
    css
  )
  if (!block?.[1]) throw new Error(`${selector} block not found`)
  return [...block[1].matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1])
}

describe("theme tokens", () => {
  it("defines every :root token in .dark", () => {
    const dark = new Set(tokensOf(String.raw`\.dark`))
    const missing = tokensOf(":root").filter(
      // --radius is the same in both themes: shadcn defines it once in :root.
      (token) => token !== "--radius" && !dark.has(token)
    )
    expect(missing).toEqual([])
  })
})
