import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { createDraftQuote, ensureSender, sendDraftQuote } from "./quotes"

// The tests run one after the other, each on a quote of its own. Their tags
// add a digit to the time of the run: another spec started a millisecond
// later never shares them.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const acceptedTag = run * 10 + 1
const declinedTag = run * 10 + 2

// The badge of the quote, next to its number.
const badge = (page: Page, quoteNumber: string, label: string) =>
  page
    .locator("header")
    .filter({ hasText: quoteNumber })
    .getByText(label, { exact: true })

// A quote of this run, created then sent from its screen.
async function sentQuote(page: Page, tag: number) {
  await ensureSender(page, `devis-${tag}@atelier.test`)
  const quoteNumber = await createDraftQuote(page, tag)
  await sendDraftQuote(page, quoteNumber)
  return quoteNumber
}

test("a sent quote marked accepted shows its badge, and counts in the revenue of the month", async ({
  page
}) => {
  const quoteNumber = await sentQuote(page, acceptedTag)

  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Marquer accepté" })
    .click()

  await expect(
    page.getByText(
      new RegExp(
        `^${quoteNumber} accepté : il compte dans le chiffre d’affaires d(e |’)\\p{L}+\\.$`,
        "u"
      )
    )
  ).toBeVisible()
  await expect(badge(page, quoteNumber, "Accepté")).toBeVisible()
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(badge(page, quoteNumber, "Accepté")).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Marquer accepté" })
  ).toHaveCount(0)
})

test("a sent quote marked declined shows its badge", async ({ page }) => {
  const quoteNumber = await sentQuote(page, declinedTag)

  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Marquer refusé" })
    .click()

  await expect(page.getByText(`${quoteNumber} refusé.`)).toBeVisible()
  await expect(badge(page, quoteNumber, "Refusé")).toBeVisible()
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(badge(page, quoteNumber, "Refusé")).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Marquer refusé" })
  ).toHaveCount(0)
})
