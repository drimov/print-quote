import { expect, test } from "@playwright/test"

// The client sheet (/clients/$id) needs a real client, and the clients table is
// shared with e2e/clients.spec.ts: its overflow is checked there.
const routes = [
  "/",
  "/quotes",
  "/quotes/new",
  "/quotes/D-20261202-01",
  "/quotes/D-20261126-01",
  "/quotes/D-20261128-01",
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
