import { readFileSync } from "node:fs"

import { expect, type Locator, type Page } from "@playwright/test"

import { expectQuoteLoaded, openPage, summaryRow } from "./helpers"

// Creates a draft quote from the synthetic OrcaSlicer G-code, with a printer,
// a spool, a client and a part named after `run`, so that specs running in
// parallel never share them; gives back its number.
export async function createDraftQuote(
  page: Page,
  run: number,
  { quantity = "10", margin = "50 %" } = {}
) {
  const printerModel = `Core One ${run}`
  const brand = `Atelier${run}`
  const partName = `support-${run}`
  const gcode = readFileSync(
    "src/services/__tests__/fixtures/sample.gcode",
    "utf8"
  )
    .replace("; filament_vendor = Prusament", `; filament_vendor = ${brand}`)
    .replace(
      "; printer_model = Voron 2.4 350",
      `; printer_model = ${printerModel}`
    )
    .replaceAll("phone-stand.stl", `${partName}.stl`)

  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const printerForm = page.getByRole("dialog")
  await printerForm.getByLabel("Modèle").fill(printerModel)
  await printerForm.getByLabel("Prix d’achat", { exact: true }).fill("1 600")
  await printerForm.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await printerForm.getByLabel("Puissance moyenne").fill("200 W")
  await printerForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.").last()).toBeVisible()
  // The list read again shows it.
  await expect(
    page.getByRole("heading", { name: printerModel, exact: true })
  ).toBeVisible()

  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: `${partName}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(gcode)
  })
  await expect(page.getByText(`${partName}.gcode`)).toBeVisible()
  await page.getByRole("button", { name: "Créer la bobine" }).click()
  const spoolForm = page.getByRole("dialog")
  await spoolForm.getByLabel("Nom de la couleur").fill("orange")
  await spoolForm.getByLabel("Prix d’achat", { exact: true }).fill("25")
  await spoolForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.").last()).toBeVisible()
  await expect(summaryRow(page, "Imprimante")).toContainText(printerModel)

  await page.getByRole("combobox", { name: "Client" }).click()
  await page.getByRole("option", { name: "Nouveau client…" }).click()
  const clientForm = page.getByRole("dialog", { name: "Nouveau client" })
  await clientForm.getByLabel("Société").fill(`Garage Moreau ${run}`)
  await clientForm.getByLabel("Email").fill("contact@garage-moreau.fr")
  await clientForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(clientForm).toBeHidden()

  await page.getByLabel("Marge réelle").fill(margin)
  await page.getByLabel("Quantité").fill(quantity)
  await page.getByRole("button", { name: "Calculer le devis" }).click()
  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  const quoteNumber = new URL(page.url()).pathname.split("/").pop() ?? ""
  await expectQuoteLoaded(page, quoteNumber)
  return quoteNumber
}

// "1 234,56 €" → 123456 cents.
export function centsOf(text: string) {
  return Math.round(Number(text.replace(/[^\d,]/g, "").replace(",", ".")) * 100)
}

// The sale price of a piece, under its label in its panel, in cents.
export const salePriceOf = async (panel: Locator) =>
  centsOf(
    (await panel
      .locator("dl > div")
      .filter({
        has: panel.page().getByText("Prix de vente HT", { exact: true })
      })
      .locator("dd")
      .textContent()) ?? ""
  )

// A row of the cost breakdown of the piece shown, found by its label.
export const costRow = (page: Page, label: string) =>
  page.getByRole("row").filter({ has: page.getByText(label, { exact: true }) })

// An amount of the cost breakdown of the piece shown, in cents.
export const costOf = async (page: Page, label: string) =>
  centsOf((await costRow(page, label).locator("td").last().textContent()) ?? "")

// The group of the settings that holds the header of the PDF (story 3).
export const headerGroup = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "En-tête du devis PDF" })
  })

// The one sender address of every e2e spec: specs running in parallel share
// the settings, so they all save the same address and never undo another's.
export const e2eSender = "devis@atelier.test"

// Saves the e2e sender address in the settings (story 3), unless it is there.
export async function saveE2eSender(page: Page) {
  await openPage(page, "/settings")
  const field = headerGroup(page).getByLabel("Email d’envoi")
  if ((await field.inputValue()) === e2eSender) return
  await field.fill(e2eSender)
  await headerGroup(page).getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("En-tête enregistré.")).toBeVisible()
}

// Sends a draft to its client from its screen, with the prefilled email
// (story 25); the quote is then sent.
export async function sendDraftQuote(page: Page, quoteNumber: string) {
  await openPage(page, `/quotes/${quoteNumber}`)
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Envoyer au client" })
    .click()
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Envoyer" })
    .click()
  await expect(page.getByText(/^Devis envoyé à /)).toBeVisible()
  await expect(
    page
      .locator("header")
      .filter({ hasText: quoteNumber })
      .getByText("Envoyé", { exact: true })
  ).toBeVisible()
}

// Marks a sent quote accepted from its screen (story 26).
export async function acceptSentQuote(page: Page, quoteNumber: string) {
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Marquer accepté" })
    .click()
  await expect(
    page
      .locator("header")
      .filter({ hasText: quoteNumber })
      .getByText("Accepté", { exact: true })
  ).toBeVisible()
}

// Records a print of an accepted quote's piece from its dialog (story 31):
// its weight, failed or not; the day, the piece and the spool stay as
// prefilled, the spool checked to be this one when named. Opens the quote
// when its number is given.
export async function recordQuotePrint(
  page: Page,
  {
    quoteNumber,
    spoolName,
    weight,
    failed
  }: {
    quoteNumber?: string
    spoolName?: string
    weight: string
    failed: boolean
  }
) {
  if (quoteNumber) await openPage(page, `/quotes/${quoteNumber}`)
  const prints = page
    .getByRole("region", { name: "Impressions enregistrées" })
    .getByRole("listitem")
  const before = await prints.count()
  await page
    .getByRole("complementary")
    .getByRole("button", { name: "Enregistrer une impression" })
    .click()
  const dialog = page.getByRole("dialog")
  if (spoolName)
    await expect(dialog.getByLabel("Bobine utilisée")).toContainText(spoolName)
  await dialog.getByLabel("Filament utilisé").fill(weight)
  if (failed) await dialog.getByRole("button", { name: "Ratée" }).click()
  await dialog.getByRole("button", { name: "Enregistrer et déduire" }).click()
  await expect(dialog).toBeHidden()
  // The quote read again lists it.
  await expect(prints).toHaveCount(before + 1)
}
