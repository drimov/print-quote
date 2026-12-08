import { expect, test } from "@playwright/test"

const routes = ["/", "/design-system"]
const widths = [390, 820, 1280]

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
