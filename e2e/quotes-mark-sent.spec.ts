import { openPage, reloadPage } from "./helpers"
import { createDraftQuote } from "./quotes"
import { expect, test } from "./test"

// Runs on the server started without any email configured (project
// "without-email" of playwright.config.ts).
const run = Date.now()

test("without any email configured, a draft is marked sent and its PDF stays downloadable", async ({
  page
}) => {
  const quoteNumber = await createDraftQuote(page, run)
  await openPage(page, `/quotes/${quoteNumber}`)
  const summary = page.getByRole("complementary")
  await expect(
    summary.getByRole("button", { name: "Envoyer au client" })
  ).toHaveCount(0)

  await summary.getByRole("button", { name: "Aperçu du PDF" }).click()
  const download = page
    .getByRole("dialog")
    .getByRole("link", { name: "Télécharger le PDF" })
  await expect(download).toHaveAttribute("href", `/quotes/${quoteNumber}/pdf`)
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeHidden()

  await summary.getByRole("button", { name: "Marquer envoyé" }).click()

  await expect(page.getByText(`${quoteNumber} marqué envoyé.`)).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  const header = page.locator("header").filter({ hasText: quoteNumber })
  await expect(header.getByText("Envoyé", { exact: true })).toBeVisible()
  await reloadPage(page)
  await expect(header.getByText("Envoyé", { exact: true })).toBeVisible()
  await expect(
    summary.getByRole("button", { name: "Marquer accepté" })
  ).toBeVisible()
})
