import { readFileSync } from "node:fs"

import type { Page } from "@playwright/test"

import { openPage, summaryRow } from "./helpers"
import { expect, test } from "./test"

// The spools table is shared by the whole app: these tests run one after the
// other, the first one before the G-code's spool exists.
test.describe.configure({ mode: "serial" })

// The synthetic OrcaSlicer G-code (2 copies, 8,93 cm³ at 1,27 g/cm³ = 11,34 g),
// with a material and a brand of its own: the spools the other specs add in
// parallel never match it.
const sample = readFileSync(
  "src/services/__tests__/fixtures/sample.gcode",
  "utf8"
)
const spoolName = "PCTG Fiberlogy bleu acier"

function gcode({ color = "#3A5F8C", density = "1.27", grams = "11.34" } = {}) {
  return sample
    .replace("; filament_type = PETG", "; filament_type = PCTG")
    .replace("; filament_vendor = Prusament", "; filament_vendor = Fiberlogy")
    .replace("; filament_colour = #F2701D", `; filament_colour = ${color}`)
    .replace("; filament_density = 1.27", `; filament_density = ${density}`)
    .replace("; filament used [g] = 11.34", `; filament used [g] = ${grams}`)
}

async function importGcode(page: Page, text = gcode()) {
  await openPage(page, "/quotes/new")
  await page.getByLabel("Fichier G-code").setInputFiles({
    name: "bracket.gcode",
    mimeType: "text/plain",
    buffer: Buffer.from(text)
  })
  await expect(page.getByText("bracket.gcode")).toBeVisible()
}

test("without a spool of its material and brand, the spool is created from the G-code, and the next G-code finds it", async ({
  page
}) => {
  await importGcode(page)
  await expect(summaryRow(page, "Bobine")).toContainText(
    "Aucune bobine en stock"
  )
  await expect(page.getByRole("status")).toContainText(
    "Le G-code demande PCTG Fiberlogy, couleur #3A5F8C : aucune bobine ne correspond."
  )

  await page.getByRole("button", { name: "Créer la bobine" }).click()
  const form = page.getByRole("dialog")
  await expect(form.getByLabel("Matériau", { exact: true })).toHaveValue("PCTG")
  await expect(form.getByLabel("Marque", { exact: true })).toHaveValue(
    "Fiberlogy"
  )
  await expect(form.getByLabel("Choisir une autre couleur")).toHaveValue(
    "#3a5f8c"
  )
  await form.getByLabel("Nom de la couleur").fill("bleu acier")
  await form.getByLabel("Prix d’achat", { exact: true }).fill("34,90")
  await form.getByRole("button", { name: "Enregistrer" }).click()

  await expect(page.getByText("Bobine ajoutée.")).toBeVisible()
  await expect(summaryRow(page, "Bobine")).toContainText(spoolName)

  await importGcode(page)
  await expect(summaryRow(page, "Bobine")).toContainText(spoolName)
  await expect(
    page.getByRole("button", { name: "Créer la bobine" })
  ).toHaveCount(0)
})

test("with spools of its material and brand in another color, the spool is chosen among them", async ({
  page
}) => {
  await importGcode(page, gcode({ color: "#E53935" }))
  await expect(page.getByRole("status")).toContainText(
    "aucune bobine de cette couleur. Choisissez la bobine ou créez-la."
  )
  await expect(
    page.getByRole("button", { name: "Créer la bobine" })
  ).toBeVisible()

  await page.getByRole("combobox", { name: "Bobine" }).click()
  await page.getByRole("option", { name: spoolName }).click()

  await expect(page.getByRole("combobox", { name: "Bobine" })).toContainText(
    spoolName
  )
})

test("a spool of another density than the profile recalculates the weight from the volume", async ({
  page
}) => {
  // A profile at 1,10 g/cm³ gives 9,82 g; the spool was created at 1,27 g/cm³.
  await importGcode(page, gcode({ density: "1.10", grams: "9.82" }))

  await expect(summaryRow(page, "Bobine")).toContainText(spoolName)
  await expect(summaryRow(page, "Filament")).toContainText("11,34 g · PCTG")
  await expect(
    page.getByText(
      "Poids recalculé depuis le volume, à la densité de la bobine."
    )
  ).toBeVisible()
})

test("a spool short of filament for the quantity shows a warning, its detail on hover", async ({
  page
}) => {
  await openPage(page, "/spools")
  const card = page.locator("article").filter({ hasText: spoolName })
  await card.getByRole("button", { name: "Peser" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Poids pesé (bobine comprise)").fill("205 g")
  await dialog.getByLabel("Poids de la bobine vide").fill("200 g")
  await dialog.getByRole("button", { name: "Enregistrer" }).click()
  await expect(card.getByText("5 g restants")).toBeVisible()

  await importGcode(page)

  const warning =
    "Attention : filament insuffisant, 5,67 g nécessaires pour 5 g en stock"
  await page.getByLabel(warning).hover()
  await expect(
    page.locator("[data-slot=popover-content]").filter({ hasText: warning })
  ).toBeVisible()
})
