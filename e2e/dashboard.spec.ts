import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { centsOf, createDraftQuote, saveSender, sendDraftQuote } from "./quotes"

// Other specs create and accept quotes in parallel: only the change brought
// by the quote of this run is compared, never an absolute value.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const tag = run * 10 + 1

// The revenue of the month, shown under its label.
const revenue = async (page: Page) => {
  await openPage(page, "/")
  const value = page
    .getByText("Chiffre d’affaires accepté", { exact: true })
    .locator("xpath=following-sibling::p[1]")
  await expect(value).toBeVisible()
  return centsOf((await value.textContent()) ?? "")
}

// The total HT of a quote, on its screen.
const quoteTotal = async (page: Page, quoteNumber: string) => {
  await openPage(page, `/quotes/${quoteNumber}`)
  return centsOf(
    (await page
      .getByRole("complementary")
      .getByText("Total HT", { exact: true })
      .locator("xpath=following-sibling::p")
      .textContent()) ?? ""
  )
}

test("a quote accepted this month adds its total HT to the revenue of the month, shown in the chart", async ({
  page
}) => {
  await saveSender(page, `devis-${tag}@atelier.test`)
  const quoteNumber = await createDraftQuote(page, tag)
  await sendDraftQuote(page, quoteNumber)
  const total = await quoteTotal(page, quoteNumber)

  const before = await revenue(page)

  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Marquer accepté" })
    .click()
  await expect(
    page.getByText(new RegExp(`^${quoteNumber} accepté`))
  ).toBeVisible()

  const after = await revenue(page)
  expect(after - before).toBe(total)

  // Hovering the month shows its revenue and its net profit.
  const thisMonth = page
    .getByRole("figure", {
      name: /^Chiffre d’affaires et bénéfice net par mois/
    })
    .locator("[tabindex='0']")
    .last()
  await thisMonth.hover()
  const tooltip = thisMonth.locator("span[aria-hidden]")
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText("Chiffre d’affaires")
  await expect(tooltip).toContainText("Bénéfice net")
  expect(centsOf((await tooltip.locator("b").nth(1).textContent()) ?? "")).toBe(
    after
  )
})
