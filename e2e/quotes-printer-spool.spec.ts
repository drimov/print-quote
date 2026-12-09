import { readFileSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

import {
  addClientFromQuoteForm,
  addPrinter,
  openPage,
  summaryRow
} from "./helpers"

// Story 34 · Choisir l'imprimante et la bobine d'un devis. The printers and
// spools tables are shared by the whole app: these tests run one after the
// other, on a printer, a material and a brand of this run only.
test.describe.configure({ mode: "serial" })

const tag = Date.now()
const archivedModel = `Archivée ${tag}`
const printerModel = `Core ${tag}`
const brand = `Prix${tag}`
const spoolName = `ASA ${brand} vert sapin`

// The synthetic OrcaSlicer G-code (2 copies, 11,34 g) with this run's
// material, brand, color and printer model.
function gcode(model: string) {
  return readFileSync("src/services/__tests__/fixtures/sample.gcode", "utf8")
    .replace("; filament_type = PETG", "; filament_type = ASA")
    .replace("; filament_vendor = Prusament", `; filament_vendor = ${brand}`)
    .replace("; filament_colour = #F2701D", "; filament_colour = #2E6B3F")
    .replace("; printer_model = Voron 2.4 350", `; printer_model = ${model}`)
}

async function importGcode(page: Page, model = printerModel) {
  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: `bracket-${tag}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(gcode(model))
  })
  await expect(page.getByText(`bracket-${tag}.gcode`)).toBeVisible()
}

// A spool of this run's reference, 1 000 g, at this purchase price.
async function addSpool(page: Page, price: string) {
  await openPage(page, "/spools")
  await page.getByRole("button", { name: "Ajouter une bobine" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Matériau", { exact: true }).fill("ASA")
  await dialog.getByLabel("Marque", { exact: true }).fill(brand)
  await dialog.getByLabel("Choisir une autre couleur").fill("#2e6b3f")
  await dialog.getByLabel("Nom de la couleur").fill("vert sapin")
  await dialog.getByLabel("Prix d’achat", { exact: true }).fill(price)
  await dialog.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.").last()).toBeVisible()
}

// Fills the quote form for this quantity and calculates the quote.
async function calculate(page: Page, quantity: string) {
  await addClientFromQuoteForm(page, `Client ${tag}-${quantity}`)
  await page.getByLabel("Marge réelle").fill("50 %")
  await page.getByLabel("Quantité").fill(quantity)
}

test("an archived printer is neither recognized nor offered for a new quote", async ({
  page
}) => {
  await addPrinter(page, printerModel)
  await addPrinter(page, archivedModel)
  await openPage(page, "/printers")
  await page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: archivedModel }) })
    .getByRole("button", { name: "Archiver" })
    .click()
  await expect(
    page.getByText(
      `${archivedModel} archivée : elle n’est plus proposée pour un nouveau devis.`
    )
  ).toBeVisible()

  await importGcode(page, archivedModel)

  await expect(
    page.getByText(
      `Modèle du G-code : ${archivedModel}, non reconnu. Choisissez l’imprimante.`
    )
  ).toBeVisible()
  await page.getByRole("combobox", { name: "Imprimante" }).click()
  await expect(page.getByRole("option", { name: printerModel })).toBeVisible()
  await expect(page.getByRole("option", { name: archivedModel })).toHaveCount(0)
})

test("the line takes the price per kg of the last spool bought of its reference", async ({
  page
}) => {
  await addSpool(page, "20")
  await addSpool(page, "40")

  await importGcode(page)
  await expect(summaryRow(page, "Bobine")).toContainText(spoolName)
  await calculate(page, "2")
  await page.getByRole("button", { name: "Calculer le devis" }).click()

  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  // 2 pieces of 5,67 g = 11,34 g at 40 € the kg, not 20 €.
  await expect(summaryRow(page, "Filament")).toContainText("0,45 €")
})

test("a spool short for the quantity shows a warning, and the quote stays usable", async ({
  page
}) => {
  await importGcode(page)
  await calculate(page, "999")

  // 999 pieces of 5,67 g, for the 2 × 1 000 g of the reference.
  const warning =
    "Attention : filament insuffisant, 5 664,33 g nécessaires pour 2 000 g en stock"
  await page.getByLabel(warning).hover()
  await expect(
    page.locator("[data-slot=popover-content]").filter({ hasText: warning })
  ).toBeVisible()

  await page.getByRole("button", { name: "Calculer le devis" }).click()

  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  await expect(
    page.getByRole("status").filter({ hasText: "insuffisant" })
  ).toHaveText(
    `Stock d’${spoolName} insuffisant : 5 665 g nécessaires, 2 000 g en bobine.`
  )
  await expect(
    page.getByRole("button", { name: "Envoyer au client" }).first()
  ).toBeVisible()
})
