import { readFileSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

import { openPage, summaryRow } from "./helpers"

// The quote is made of a printer, a spool and a client the other specs share:
// these tests run one after the other, on names of their own for this run.
test.describe.configure({ mode: "serial" })

const run = Date.now()
const printerModel = `Core One ${run}`
const brand = `Atelier${run}`
const partName = `support-${run}`
const company = `Garage Moreau ${run}`

// The synthetic OrcaSlicer G-code (2 copies of 11,34 g, 2 h 5 min 12 s), with
// a printer, a filament and a part of this run.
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

// The number of the quote created by the first test.
let quoteNumber = ""

async function importGcode(page: Page) {
  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: `${partName}.gcode`,
    mimeType: "text/plain",
    buffer: Buffer.from(gcode)
  })
  await expect(page.getByText(`${partName}.gcode`)).toBeVisible()
}

test("a one-off part is calculated into a draft quote, for a client created from the form", async ({
  page
}) => {
  await openPage(page, "/printers")
  await page.getByRole("button", { name: "Ajouter une imprimante" }).click()
  const printerForm = page.getByRole("dialog")
  await printerForm.getByLabel("Modèle").fill(printerModel)
  await printerForm.getByLabel("Prix d’achat", { exact: true }).fill("1 600")
  await printerForm.getByLabel("Durée de vie", { exact: true }).fill("8 000 h")
  await printerForm.getByLabel("Puissance moyenne").fill("200 W")
  await printerForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Imprimante ajoutée.").last()).toBeVisible()

  await importGcode(page)
  await page.getByRole("button", { name: "Créer la bobine" }).click()
  const spoolForm = page.getByRole("dialog")
  await spoolForm.getByLabel("Nom de la couleur").fill("orange")
  await spoolForm.getByLabel("Prix d’achat", { exact: true }).fill("25")
  await spoolForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(page.getByText("Bobine ajoutée.").last()).toBeVisible()
  await expect(summaryRow(page, "Bobine")).toContainText(`PETG ${brand} orange`)
  await expect(summaryRow(page, "Imprimante")).toContainText(printerModel)

  await expect(page.getByLabel("Objet")).toHaveValue(partName)
  await expect(page.getByLabel("Désignation")).toHaveValue(partName)

  await page.getByRole("combobox", { name: "Client" }).click()
  await page.getByRole("option", { name: "Nouveau client…" }).click()
  const clientForm = page.getByRole("dialog", { name: "Nouveau client" })
  await clientForm.getByLabel("Société").fill(company)
  await clientForm.getByLabel("Email").fill("contact@garage-moreau.fr")
  await clientForm.getByRole("button", { name: "Enregistrer" }).click()
  await expect(clientForm).toBeHidden()
  await expect(page.getByText("Client ajouté.").last()).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Client" })).toContainText(
    company
  )

  await page.getByLabel("Marge réelle").fill("50 %")
  await page.getByLabel("Quantité").fill("10")
  await page.getByRole("button", { name: "Calculer le devis" }).click()

  await expect(page).toHaveURL(/\/quotes\/D-\d{8}-\d{2}$/)
  quoteNumber = new URL(page.url()).pathname.split("/").pop() ?? ""

  // Opened again from the server.
  await openPage(page, `/quotes/${quoteNumber}`)
  await expect(
    page.getByRole("heading", { level: 1, name: quoteNumber })
  ).toBeVisible()
  await expect(page.getByText("Brouillon", { exact: true })).toBeVisible()
  const piece = page.getByRole("button", { name: `10 × ${partName}` })
  // 10 pieces of 5,67 g, 2 copies on each plate of 2 h 05, or 3 h once
  // another spec has the print time rounded up.
  await expect(piece).toContainText(`PETG ${brand} orange, 57 g`)
  await expect(piece).toContainText(
    new RegExp(`${printerModel}, 5 plateaux de (2 h 05|3 h)`)
  )
  for (const item of [
    "Filament",
    "Électricité",
    "Usure machine",
    "Échecs",
    "Consommables",
    "Frais fixes",
    "Main-d’œuvre",
    "Autres coûts",
    "Coût de revient"
  ])
    await expect(
      page.getByRole("cell", { name: item, exact: true })
    ).toBeVisible()
  const summary = page.getByRole("complementary")
  for (const figure of [
    "Bénéfice net",
    "Marge réelle",
    "Gain horaire",
    "Temps passé"
  ])
    await expect(summary.getByText(figure, { exact: true })).toBeVisible()
  const labor = page.getByRole("region", { name: "Main-d’œuvre, par étape" })
  await expect(labor.getByLabel("Préparation dans le slicer")).toHaveValue(
    "10 min"
  )
  await expect(labor.getByLabel("Contrôle qualité")).toHaveValue("2 min")

  await openPage(page, "/clients")
  await expect(
    page.getByRole("link", { name: new RegExp(company) })
  ).toBeVisible()
})

test("an empty subject, a quantity out of 1 to 999 or a margin above 95 % is refused", async ({
  page
}) => {
  await importGcode(page)
  await expect(summaryRow(page, "Bobine")).toContainText(`PETG ${brand} orange`)

  await page.getByLabel("Objet").fill("")
  await page.getByLabel("Quantité").fill("1000")
  await page.getByLabel("Marge réelle").fill("96 %")
  await page.getByRole("button", { name: "Calculer le devis" }).click()

  await expect(
    page.getByText("L’objet est obligatoire, 80 caractères au plus.")
  ).toBeVisible()
  await expect(
    page.getByText("La quantité va de 1 à 999, en nombre entier.")
  ).toBeVisible()
  await expect(page.getByText("La marge réelle va de 0 à 95 %.")).toBeVisible()
  await expect(page).toHaveURL(/\/quotes\/new$/)
})

test("the quote has no horizontal overflow on any screen", async ({ page }) => {
  expect(quoteNumber).not.toBe("")
  for (const width of [360, 767, 768, 1023, 1024, 1279, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`/quotes/${quoteNumber}`)
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth
    }))
    expect(scrollWidth, `${width}px`).toBeLessThanOrEqual(clientWidth)
  }
})
