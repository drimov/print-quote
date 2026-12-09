import { expect, test } from "@playwright/test"

// The client sheet (/clients/$id) needs a real client, and the clients table is
// shared with e2e/clients.spec.ts: its overflow is checked there. A quote
// (/quotes/$number) needs a real quote: its overflow is checked in
// e2e/quotes-one-off-part.spec.ts.
const routes = [
  "/",
  "/quotes",
  "/quotes/new",
  "/products",
  "/spools",
  "/clients",
  "/printers",
  "/settings",
  "/design-system"
]
const widths = [360, 767, 768, 1023, 1024, 1279, 1280, 1920]

for (const route of routes) {
  for (const width of widths) {
    test(`no horizontal overflow on ${route} at ${width}px`, async ({
      page
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(route)
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      }))
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
    })
  }
}
