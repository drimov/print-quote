import { readFile } from "node:fs/promises"

import { expect, test, type Page } from "@playwright/test"

import { openPage } from "./helpers"
import { createDraftQuote } from "./quotes"

// The quote is created by the first test and previewed by the next ones: they
// run one after the other. The header and the legal notices come from the
// settings other specs change in parallel: only this quote's values are read.
test.describe.configure({ mode: "serial" })

const run = Date.now()
let quoteNumber = ""

const summary = (page: Page) => page.getByRole("complementary")
// The white paper of the preview: what the client receives.
const paper = (page: Page) => page.getByRole("dialog").getByRole("article")

async function openPreview(page: Page) {
  await openPage(page, `/quotes/${quoteNumber}`)
  await summary(page).getByRole("button", { name: "Aperçu du PDF" }).click()
  await expect(paper(page)).toBeVisible()
}

test("the preview holds the client, the number, the dates, the lines, the totals, the terms and the approval box", async ({
  page
}) => {
  quoteNumber = await createDraftQuote(page, run)
  await openPreview(page)

  await expect(
    paper(page).getByRole("heading", { name: `Devis ${quoteNumber}` })
  ).toBeVisible()
  await expect(paper(page)).toContainText(`Garage Moreau ${run}`)
  await expect(paper(page)).toContainText(/Émis le .+, valable jusqu’au .+\./)
  await expect(
    paper(page).getByRole("cell", { name: `support-${run}` })
  ).toBeVisible()
  for (const label of [
    "Total HT",
    "Acompte à la commande",
    "Solde à la livraison",
    "Délai de réalisation",
    "Conditions de paiement : acompte à la commande, solde à la livraison.",
    "Bon pour accord, date et signature :"
  ])
    await expect(paper(page)).toContainText(label)
})

test("the preview never shows the costs, the margin or the profit", async ({
  page
}) => {
  await openPreview(page)

  await expect(paper(page)).not.toContainText(/Coût|Marge|Bénéfice|Gain/)
})

test("the preview has no line for a rush surcharge or a discount of 0, then shows them once saved", async ({
  page
}) => {
  await openPreview(page)
  await expect(paper(page)).not.toContainText(/Majoration|Remise/)

  await page.getByRole("button", { name: "Fermer" }).click()
  const panel = page.getByRole("region", { name: "Ajustements du devis" })
  await panel.getByLabel("Urgence", { exact: true }).fill("20 %")
  await panel.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Ajustements enregistrés.").last()).toBeVisible()

  await openPreview(page)
  await expect(paper(page)).toContainText("Majoration urgence (20 %)")
  await expect(paper(page)).not.toContainText("Remise")
})

test("the preview downloads the PDF file of the quote", async ({ page }) => {
  await openPreview(page)

  const downloading = page.waitForEvent("download")
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Télécharger le PDF" })
    .click()
  const download = await downloading

  expect(download.suggestedFilename()).toBe(`${quoteNumber}.pdf`)
  const file = await readFile(await download.path())
  expect(file.subarray(0, 5).toString("latin1")).toBe("%PDF-")
})
