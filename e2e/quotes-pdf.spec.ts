import { readFile } from "node:fs/promises"

import type { Page } from "@playwright/test"

import { openPage, summary } from "./helpers"
import {
  acceptSentQuote,
  createDraftQuote,
  headerGroup,
  saveE2eSender,
  sendDraftQuote
} from "./quotes"
import { expect, test } from "./test"

// The quote is created by the first test and previewed by the next ones: they
// run one after the other. The header and the legal notices come from the
// settings other specs change in parallel: only this quote's values are read.
test.describe.configure({ mode: "serial" })

const run = Date.now()
let quoteNumber = ""

// The white paper of the preview: what the client receives.
const paper = (page: Page) => page.getByRole("dialog").getByRole("article")

async function openPreview(page: Page) {
  await openPage(page, `/quotes/${quoteNumber}`)
  await summary(page).getByRole("button", { name: "Aperçu du PDF" }).click()
  await expect(paper(page)).toBeVisible()
}

test("the preview has no line for a rush surcharge or a discount of 0, then shows them once saved", async ({
  page
}) => {
  quoteNumber = await createDraftQuote(page, run)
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

test("the PDF route is an attachment named after the quote number", async ({
  request
}) => {
  const response = await request.get(`/quotes/${quoteNumber}/pdf`)

  expect(response.status()).toBe(200)
  expect(response.headers()["content-type"]).toBe("application/pdf")
  expect(response.headers()["content-disposition"]).toBe(
    `attachment; filename="${quoteNumber}.pdf"`
  )
})

test("the PDF route is not found for an unknown or too long number", async ({
  request
}) => {
  expect((await request.get("/quotes/D-00000000-99/pdf")).status()).toBe(404)
  expect((await request.get(`/quotes/D-${"0".repeat(30)}/pdf`)).status()).toBe(
    404
  )
})

// Saves this address in the header of the settings. No other spec sets the
// address; saveE2eSender saves the whole header form too, but only while the
// sender email is not yet the e2e one, so it is a no-op once the first run has
// set it.
async function saveHeaderAddress(page: Page, address: string) {
  await openPage(page, "/settings")
  await headerGroup(page).getByLabel("Adresse").fill(address)
  await headerGroup(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("En-tête enregistré.")).toBeVisible()
}

test("a sent quote keeps the header it was sent with when the settings change", async ({
  page
}) => {
  const sentNumber = await createDraftQuote(page, run + 1)
  await saveE2eSender(page)
  await saveHeaderAddress(page, `Adresse à l’envoi ${run}`)
  await sendDraftQuote(page, sentNumber)
  await saveHeaderAddress(page, `Adresse changée ${run}`)

  await openPage(page, `/quotes/${sentNumber}`)
  await acceptSentQuote(page, sentNumber)
  await summary(page).getByRole("button", { name: "Aperçu du PDF" }).click()
  await expect(paper(page)).toContainText(`Adresse à l’envoi ${run}`)
  await expect(paper(page)).not.toContainText(`Adresse changée ${run}`)
})
