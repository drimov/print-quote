import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { centsOf, createDraftQuote } from "./quotes"

// The quote is created by the first test and adjusted by the next ones: they
// run one after the other. Its amounts depend on the settings other specs
// change in parallel: only amounts of this quote are compared.
test.describe.configure({ mode: "serial" })

const run = Date.now()
let quoteNumber = ""
// The total HT once the rush surcharge and the discount are saved.
let adjustedTotal = ""

const panel = (page: Page) =>
  page.getByRole("region", { name: "Ajustements du devis" })
const summary = (page: Page) => page.getByRole("complementary")
// The total HT of the summary column, under its label.
const total = (page: Page) =>
  summary(page)
    .getByText("Total HT", { exact: true })
    .locator("xpath=following-sibling::p[1]")
const summaryRow = (page: Page, label: string) =>
  summary(page)
    .locator("dl > div")
    .filter({ has: page.getByText(label, { exact: true }) })

async function adjust(page: Page, values: Record<string, string>) {
  for (const [label, value] of Object.entries(values))
    await panel(page).getByLabel(label, { exact: true }).fill(value)
  await panel(page).getByRole("button", { name: "Enregistrer" }).click()
}

test("the rush surcharge raises the total HT and the discount lowers it", async ({
  page
}) => {
  // 999 pieces: a total far above any minimum price of the settings.
  quoteNumber = await createDraftQuote(page, run, { quantity: "999" })
  await openPage(page, `/quotes/${quoteNumber}`)
  const subtotal = (await total(page).textContent()) ?? ""

  await adjust(page, { Urgence: "20 %" })
  await expect(page.getByText("Ajustements enregistrés.").last()).toBeVisible()
  await expect(summaryRow(page, "Sous-total des pièces")).toContainText(
    subtotal
  )
  await expect(summaryRow(page, "Urgence")).toContainText("+ 20 %, soit")
  await expect(total(page)).not.toHaveText(subtotal)
  const rushed = (await total(page).textContent()) ?? ""
  expect(centsOf(rushed)).toBeGreaterThan(centsOf(subtotal))

  // Saved on the server: still there once the page is opened again.
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(panel(page).getByLabel("Urgence")).toHaveValue("20 %")
  await adjust(page, {
    "Remise sur le total": "10 %",
    "Acompte demandé": "30 %",
    "Délai de réalisation": "15 jours ouvrés"
  })
  await expect(page.getByText("Ajustements enregistrés.").last()).toBeVisible()
  await expect(summaryRow(page, "Remise")).toContainText("− 10 %, soit")
  await expect(total(page)).not.toHaveText(rushed)
  adjustedTotal = (await total(page).textContent()) ?? ""
  expect(centsOf(adjustedTotal)).toBeLessThan(centsOf(rushed))
  expect(centsOf(adjustedTotal)).toBeGreaterThan(centsOf(subtotal))

  // The deposit and the balance follow the adjusted total.
  const deposit = centsOf(
    (await summaryRow(page, "Acompte de 30 %").locator("dd").textContent()) ??
      ""
  )
  const balance = centsOf(
    (await summaryRow(page, "Solde").locator("dd").textContent()) ?? ""
  )
  expect(deposit).toBe(Math.round((centsOf(adjustedTotal) * 30) / 100))
  expect(deposit + balance).toBe(centsOf(adjustedTotal))
})

test("a rush surcharge, a discount or a deposit outside 0 to 100 %, or a lead time outside 0 to 365 business days, is refused", async ({
  page
}) => {
  expect(quoteNumber).not.toBe("")
  await openPage(page, `/quotes/${quoteNumber}`)

  await adjust(page, {
    Urgence: "101 %",
    "Remise sur le total": "150 %",
    "Acompte demandé": "-1 %",
    "Délai de réalisation": "366 jours ouvrés"
  })

  await expect(page.getByText("L’urgence va de 0 à 100 %.")).toBeVisible()
  await expect(page.getByText("La remise va de 0 à 100 %.")).toBeVisible()
  await expect(page.getByText("L’acompte va de 0 à 100 %.")).toBeVisible()
  await expect(
    page.getByText("Le délai de réalisation va de 0 à 365 jours ouvrés.")
  ).toBeVisible()

  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(panel(page).getByLabel("Urgence")).toHaveValue("20 %")
  await expect(total(page)).toHaveText(adjustedTotal)
})

test("on a tablet and a phone, the bar keeps the adjusted total HT, the net profit and the real margin in sight while the quote scrolls", async ({
  page
}) => {
  expect(adjustedTotal).not.toBe("")
  for (const width of [768, 360]) {
    await page.setViewportSize({ width, height: 800 })
    await openPage(page, `/quotes/${quoteNumber}`)
    const bar = page.getByRole("region", { name: "Résumé du devis" })
    for (const share of [0, 0.5, 1]) {
      await page.evaluate(
        (part) =>
          window.scrollTo(0, document.documentElement.scrollHeight * part),
        share
      )
      await expect(bar, `${width}px, ${share}`).toBeInViewport()
    }
    await expect(bar).toContainText(adjustedTotal)
    await expect(bar).toContainText("Bénéfice net")
    await expect(bar).toContainText("%")
  }
})

test("the adjusted quote has no horizontal overflow on any screen", async ({
  page
}) => {
  expect(quoteNumber).not.toBe("")
  for (const width of [360, 767, 768, 1023, 1024, 1279, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`/quotes/${quoteNumber}`)
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }))
    expect(scrollWidth, `${width}px`).toBeLessThanOrEqual(clientWidth)
  }
})
