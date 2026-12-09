import { readFileSync } from "node:fs"

import { expect, test } from "@playwright/test"

import { openPage, summaryRow } from "./helpers"

// The quote is made of a printer, a spool and a client the other specs share:
// names of their own for this run. The amounts depend on settings other specs
// change in parallel: they are checked by the unit tests.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const printerModel = `MK4S ${run}`
const brand = `Fil${run}`
const partName = `clip-${run}`
const company = `Atelier Roux ${run}`

// The synthetic OrcaSlicer G-code, with a printer, a filament and a part of
// this run.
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

test("a calculated quote counts the failures in the cost price of its piece", async ({
  page
}) => {
  // A printer with a preheat, and the usual wear parts, its nozzle among them.
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const printerForm = page.getByRole("dialog")
  await printerForm.getByLabel("Modèle").fill(printerModel)
  await printerForm.getByLabel("Prix d’achat", { exact: true }).fill("1 600")
  await printerForm.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await printerForm.getByLabel("Puissance moyenne").fill("200 W")
  await printerForm.getByLabel("Préchauffage").fill("10 min")
  await printerForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.").last()).toBeVisible()

  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: `${partName}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(gcode)
  })
  await expect(page.getByText(`${partName}.gcode`)).toBeVisible()
  await page.getByRole("button", { name: "Créer la bobine" }).click()
  const spoolForm = page.getByRole("dialog")
  await spoolForm.getByLabel("Nom de la couleur").fill("vert")
  await spoolForm.getByLabel("Prix d’achat", { exact: true }).fill("25")
  await spoolForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.").last()).toBeVisible()
  await expect(summaryRow(page, "Imprimante")).toContainText(printerModel)

  await page.getByRole("combobox", { name: "Client" }).click()
  await page.getByRole("option", { name: "Nouveau client…" }).click()
  const clientForm = page.getByRole("dialog", { name: "Nouveau client" })
  await clientForm.getByLabel("Société").fill(company)
  await clientForm.getByLabel("Email").fill("contact@atelier-roux.fr")
  await clientForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(clientForm).toBeHidden()

  await page.getByLabel("Marge réelle").fill("50 %")
  await page.getByLabel("Quantité").fill("4")
  await page.getByRole("button", { name: "Calculer le devis" }).click()
  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  const quoteNumber = new URL(page.url()).pathname.split("/").pop() ?? ""

  // Opened again from the server: the failures sit between the machine wear
  // and the consumables.
  await openPage(page, `/quotes/${quoteNumber}`)
  const items = page
    .getByRole("table")
    .filter({ hasText: "Détail du coût de revient" })
    .getByRole("row")
    .filter({ has: page.getByRole("cell") })
  await expect(items.nth(2)).toContainText("Usure machine")
  await expect(items.nth(3)).toContainText("Échecs")
  await expect(items.nth(4)).toContainText("Consommables")
  await expect(
    page.getByRole("cell", { name: "Échecs", exact: true })
  ).toBeVisible()
})
