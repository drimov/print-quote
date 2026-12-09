import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { createDraftQuote, ensureSender, sendDraftQuote } from "./quotes"

// The quotes table is shared with the other specs: these tests run one after
// the other and only look for the quotes of this run, by their subject, the
// name of their part.
test.describe.configure({ mode: "serial" })

const base = Date.now() * 10
const deleteAction = "Supprimer le brouillon"

// The row of the quote of this part in the list.
const quoteRow = (page: Page, run: number) =>
  page.getByRole("link", { name: new RegExp(`support-${run}\\b`) })

test("a deleted draft is no longer in the list", async ({ page }) => {
  const run = base + 1
  const quoteNumber = await createDraftQuote(page, run)
  await openPage(page, "/quotes")
  await expect(quoteRow(page, run)).toBeVisible()

  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: deleteAction })
    .click()

  await expect(page.getByText(`${quoteNumber} supprimé.`)).toBeVisible()
  await expect(page).toHaveURL(/\/quotes$/)
  await expect(quoteRow(page, run)).toBeHidden()
  await openPage(page, "/quotes")
  await expect(quoteRow(page, run)).toBeHidden()
})

test("a sent quote cannot be deleted", async ({ page }) => {
  const run = base + 2
  const quoteNumber = await createDraftQuote(page, run)
  await expect(
    page.getByRole("complementary").getByRole("button", { name: deleteAction })
  ).toBeVisible()
  await ensureSender(page, `devis-${run}@atelier.test`)

  await sendDraftQuote(page, quoteNumber)

  await expect(
    page.getByRole("complementary").getByRole("button", { name: deleteAction })
  ).toBeHidden()
  await openPage(page, "/quotes")
  await expect(quoteRow(page, run)).toBeVisible()
})
