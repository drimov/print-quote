import { expect, type Page } from "@playwright/test"

import { openPage } from "./helpers"

const headerGroup = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "En-tête du devis PDF" })
  })

// Saves this sender address in the settings (story 3).
export async function saveSender(page: Page, sender: string) {
  await openPage(page, "/settings")
  await headerGroup(page).getByLabel("Email d’envoi").fill(sender)
  await headerGroup(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("En-tête enregistré.")).toBeVisible()
}

// Sends a draft to its client through the screen, with its prefilled subject
// and message (story 25); the quote's page stays open, the quote sent. The
// sender address of the settings is kept, so as not to change the one another
// spec checks; one of this run is saved only when there is none.
export async function sendDraftQuote(
  page: Page,
  quoteNumber: string,
  run: number
) {
  await openPage(page, "/settings")
  const senderField = headerGroup(page).getByLabel("Email d’envoi")
  if ((await senderField.inputValue()) === "")
    await saveSender(page, `devis-${run}@atelier.test`)
  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Envoyer au client" })
    .click()
  const dialog = page.getByRole("dialog")
  await dialog.getByRole("button", { name: "Envoyer" }).click()
  await expect(dialog).toBeHidden()
  const header = page.locator("header").filter({ hasText: quoteNumber })
  await expect(header.getByText("Envoyé", { exact: true })).toBeVisible()
}
