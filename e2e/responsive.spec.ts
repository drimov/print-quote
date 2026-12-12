import { openPage } from "./helpers"
import { createDraftQuote } from "./quotes"
import { expect, test } from "./test"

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

// The screens checked: all of them locally; in the CI, those a PR touches,
// named by the filters of .github/workflows/ci.yml, and all of them when a part
// they share changes ("shared") or the filters are unknown ("all").
const screensOf: Record<string, string[]> = {
  dashboard: ["/"],
  quotes: ["/quotes", "/quotes/new"],
  products: ["/products"],
  spools: ["/spools"],
  clients: ["/clients"],
  printers: ["/printers"],
  settings: ["/settings"],
  "design-system": ["/design-system"]
}
const scope = process.env.E2E_RESPONSIVE_SCOPE
const touched: string[] =
  !scope || scope === "all" ? ["shared"] : (JSON.parse(scope) as string[])
const checked = (route: string) =>
  touched.includes("shared") ||
  touched.some((filter) => screensOf[filter]?.includes(route))

for (const route of routes.filter(checked)) {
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

// On a desktop, the chart keeps the height of its panel, and a card of a list
// keeps the width of its column, even alone in the list.
if (["/", "/spools", "/printers"].some(checked))
  test.describe("desktop layout", () => {
    // One worker for the whole group: its quote is created once.
    test.describe.configure({ mode: "serial" })

    test.beforeAll(async ({ browser }) => {
      const page = await browser.newPage()
      // A quote, with its printer and spool: the dashboard and both lists show.
      await createDraftQuote(page, Date.now() * 10 + 7)
      await page.close()
    })

    // The spools grid already has several columns from the md breakpoint.
    if (checked("/spools"))
      test("a card of /spools is one column of several at 768px", async ({
        page
      }) => {
        await page.setViewportSize({ width: 768, height: 900 })
        await openPage(page, "/spools")
        const card = page.locator("article").first()
        await expect(card).toBeVisible()
        const columns = await card.evaluate(
          (element) =>
            getComputedStyle(
              element.parentElement as HTMLElement
            ).gridTemplateColumns.split(" ").length
        )
        expect(columns).toBeGreaterThan(1)
      })

    for (const width of [1024, 1280, 1920]) {
      if (checked("/"))
        test(`the 12-month chart stays under 600px high at ${width}px`, async ({
          page
        }) => {
          await page.setViewportSize({ width, height: 900 })
          await openPage(page, "/")
          const chart = page.getByRole("figure", {
            name: /^Chiffre d’affaires et bénéfice net par mois/
          })
          const box = await chart.boundingBox()
          expect(box?.height).toBeLessThan(600)
          // The chart stays inside its panel: it never sets the panel's height.
          const panel = await chart
            .locator("xpath=ancestor::div[1]")
            .boundingBox()
          expect(box?.height).toBeLessThanOrEqual(panel?.height ?? 0)
        })

      // A printer card needs 400px for its wear parts table: one column at 1024.
      const lists = width === 1024 ? ["/spools"] : ["/spools", "/printers"]
      for (const route of lists.filter(checked))
        test(`a card of ${route} is one column of several at ${width}px`, async ({
          page
        }) => {
          await page.setViewportSize({ width, height: 900 })
          await openPage(page, route)
          const card = page.locator("article").first()
          await expect(card).toBeVisible()
          // Its grid keeps empty columns: the card never takes the whole row.
          const columns = await card.evaluate(
            (element) =>
              getComputedStyle(
                element.parentElement as HTMLElement
              ).gridTemplateColumns.split(" ").length
          )
          expect(columns).toBeGreaterThan(1)
        })
    }
  })
